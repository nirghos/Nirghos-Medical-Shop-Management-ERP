from datetime import timedelta

from django.db import transaction
from django.db.models import Count, F, Q, Sum
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.catalog.models import Medicine
from common.crud import ExportMixin, ScopedSerializer, TenantScopedMixin, make_serializer, make_viewset
from common.models import D, q2
from common.permissions import user_has_permission
from common.utils import get_branch, get_business, requested_branch_id
from .models import Batch, StockAdjustment, StockLedger
from .services import lock_batch, move_stock

MODS = ("pos", "purchases", "sales", "returns", "transfers", "prescriptions", "barcode")


class BatchSerializer(make_serializer(Batch, read_only=("branch", "quarantine_qty"))):
    days_to_expiry = serializers.IntegerField(read_only=True)
    is_expired = serializers.BooleanField(read_only=True)
    stock_value = serializers.SerializerMethodField()
    medicine_name = serializers.CharField(source="medicine.name", read_only=True)
    schedule = serializers.CharField(source="medicine.schedule", read_only=True)
    gst_rate = serializers.DecimalField(source="medicine.gst_rate", max_digits=5, decimal_places=2, read_only=True)
    label = serializers.SerializerMethodField()

    def get_label(self, obj):
        return f"{obj.medicine} · {obj.batch_no} · exp {obj.expiry_date:%m/%Y} · qty {obj.qty}"

    def get_stock_value(self, obj):
        return q2(D(obj.qty) * D(obj.purchase_rate))

    def validate(self, attrs):
        attrs = super().validate(attrs)
        m, e = attrs.get("mfg_date"), attrs.get("expiry_date")
        if m and e and e <= m:
            raise serializers.ValidationError({"expiry_date": "Expiry must be after the manufacturing date."})
        return attrs


class BatchViewSet(make_viewset(Batch, "batches", search=("batch_no", "medicine__name", "medicine__barcode", "medicine__generic_name"),
                                filters=["medicine", "supplier", "status", "expiry_date"], ordering=("expiry_date",), extra_modules=("inventory", *MODS))):
    serializer_class = BatchSerializer
    action_permissions = {"quarantine": "edit", "release": "approve", "summary": "view", "write_off": "approve"}

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        today = timezone.localdate()
        view = p.get("view")
        days = int(p.get("days") or get_business(self.request).near_expiry_days)
        if view == "expired":
            qs = qs.filter(expiry_date__lt=today).filter(Q(qty__gt=0) | Q(quarantine_qty__gt=0))
        elif view == "near":
            qs = qs.filter(expiry_date__gte=today, expiry_date__lte=today + timedelta(days=days), qty__gt=0)
        elif view == "quarantine":
            qs = qs.filter(Q(status="quarantine") | Q(quarantine_qty__gt=0))
        elif view == "sellable":
            qs = qs.filter(status="active", qty__gt=0, expiry_date__gte=today)
        elif view == "instock":
            qs = qs.filter(qty__gt=0)
        return qs

    def perform_create(self, serializer):
        batch = serializer.save(**self._tenant_kwargs(serializer))
        if batch.qty:
            from .models import StockLedger as L
            L.objects.create(business=batch.business, branch=batch.branch, medicine=batch.medicine, batch=batch, txn_type="opening", qty_in=batch.qty,
                             balance=batch.qty, rate=batch.purchase_rate, ref_no=batch.batch_no, user=self.request.user)
        self._audit("create", batch)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        qs = self.get_queryset().filter(qty__gt=0)
        today = timezone.localdate()
        out = {}
        for days in (30, 60, 90, 180):
            r = qs.filter(expiry_date__gte=today, expiry_date__lte=today + timedelta(days=days)).aggregate(n=Count("id"), v=Sum(F("qty") * F("purchase_rate")))
            out[f"d{days}"] = {"batches": r["n"], "value": q2(r["v"])}
        r = self.get_queryset().filter(expiry_date__lt=today).filter(Q(qty__gt=0) | Q(quarantine_qty__gt=0)).aggregate(n=Count("id"), v=Sum(F("qty") * F("purchase_rate")))
        out["expired"] = {"batches": r["n"], "value": q2(r["v"])}
        r = self.get_queryset().filter(quarantine_qty__gt=0).aggregate(n=Count("id"), q=Sum("quarantine_qty"))
        out["quarantine"] = {"batches": r["n"], "qty": r["q"] or 0}
        return Response(out)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def quarantine(self, request, pk=None):
        """Move the whole sellable quantity of a batch (e.g. expired / suspect) to quarantine."""
        batch = lock_batch(self.get_object().pk)
        qty = int(request.data.get("qty") or batch.qty)
        if qty <= 0 or qty > batch.qty:
            raise ValidationError({"qty": f"Choose between 1 and {batch.qty}."})
        move_stock(batch, -qty, "adjustment", ref_no=batch.batch_no, note=request.data.get("note") or "Moved to quarantine", user=request.user)
        move_stock(batch, qty, "adjustment", quarantine=True)
        self._audit("update", batch, f"Quarantined {qty} of {batch}")
        return Response(self.get_serializer(batch).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def release(self, request, pk=None):
        """Inspection passed: quarantined stock becomes sellable again (blocked for expired / recalled batches)."""
        batch = lock_batch(self.get_object().pk)
        if batch.is_expired or batch.status == "recalled":
            raise ValidationError("Expired or recalled stock can never be released for sale.")
        qty = int(request.data.get("qty") or batch.quarantine_qty)
        if qty <= 0 or qty > batch.quarantine_qty:
            raise ValidationError({"qty": f"Choose between 1 and {batch.quarantine_qty}."})
        move_stock(batch, -qty, "release", quarantine=True)
        move_stock(batch, qty, "release", ref_no=batch.batch_no, note="Inspection passed", user=request.user)
        self._audit("update", batch, f"Released {qty} of {batch} from quarantine")
        return Response(self.get_serializer(batch).data)

    @action(detail=True, methods=["post"], url_path="write-off")
    @transaction.atomic
    def write_off(self, request, pk=None):
        """Destroy quarantined / expired stock (e.g. after supplier return or disposal)."""
        batch = lock_batch(self.get_object().pk)
        q_qty, s_qty = batch.quarantine_qty, batch.qty
        if q_qty:
            move_stock(batch, -q_qty, "write_off", quarantine=True)
        if s_qty and batch.is_expired:
            move_stock(batch, -s_qty, "write_off", ref_no=batch.batch_no, note="Expired - written off", user=request.user)
        self._audit("update", batch, f"Wrote off {q_qty + (s_qty if batch.is_expired else 0)} of {batch}")
        return Response(self.get_serializer(batch).data)

    @action(detail=True, methods=["post"])
    def recall(self, request, pk=None):
        batch = self.get_object()
        batch.status = "recalled"
        batch.note = (request.data.get("note") or "Manufacturer recall")[:255]
        batch.save(update_fields=["status", "note", "updated_at"])
        self._audit("update", batch, f"Batch {batch} recalled")
        return Response(self.get_serializer(batch).data)


class LedgerSerializer(ScopedSerializer):
    batch_no = serializers.CharField(source="batch.batch_no", read_only=True, default="")
    user_name = serializers.CharField(source="user.username", read_only=True, default="")

    class Meta:
        model = StockLedger
        exclude = ("is_deleted",)


class LedgerViewSet(TenantScopedMixin, ExportMixin, viewsets.ReadOnlyModelViewSet):
    queryset = StockLedger.objects.select_related("medicine", "batch", "user")
    serializer_class = LedgerSerializer
    permission_module = "inventory"
    search_fields = ["medicine__name", "ref_no", "batch__batch_no"]
    filterset_fields = {"medicine": ["exact"], "txn_type": ["exact"], "batch": ["exact"], "created_at": ["gte", "lte", "date__gte", "date__lte"]}
    ordering_fields = "__all__"
    ordering = ["-created_at"]


class AdjustmentSerializer(ScopedSerializer):
    batch_no = serializers.CharField(source="batch.batch_no", read_only=True)
    medicine_name = serializers.CharField(source="batch.medicine.name", read_only=True)
    difference = serializers.IntegerField(read_only=True)

    class Meta:
        model = StockAdjustment
        exclude = ("is_deleted",)
        read_only_fields = ("business", "branch", "system_qty", "status", "requested_by", "approved_by", "approved_at", "created_at", "updated_at")

    def validate_new_qty(self, v):
        if v < 0:
            raise serializers.ValidationError("Quantity cannot be negative.")
        return v


class AdjustmentViewSet(make_viewset(StockAdjustment, "inventory", search=("batch__batch_no", "batch__medicine__name"), filters=["status", "reason"],
                                     ordering=("-created_at",), serializer=AdjustmentSerializer)):
    action_permissions = {"approve": "approve", "reject": "approve"}

    def perform_create(self, serializer):
        batch = serializer.validated_data["batch"]
        adj = serializer.save(business=batch.business, branch=batch.branch, system_qty=batch.qty, requested_by=self.request.user)
        self._audit("create", adj, f"Stock adjustment requested for {batch}: {adj.system_qty} -> {adj.new_qty}")

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def approve(self, request, pk=None):
        adj = self.get_object()
        if adj.status != "pending":
            raise ValidationError("Already processed.")
        batch = lock_batch(adj.batch_id)
        move_stock(batch, adj.new_qty - batch.qty, "adjustment", ref_no=f"ADJ-{str(adj.pk)[:6].upper()}", note=f"{adj.get_reason_display()}. {adj.note}", user=request.user)
        adj.status, adj.approved_by, adj.approved_at = "approved", request.user, timezone.now()
        adj.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
        self._audit("update", adj, f"Approved adjustment of {batch}")
        return Response(self.get_serializer(adj).data)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        adj = self.get_object()
        if adj.status != "pending":
            raise ValidationError("Already processed.")
        adj.status, adj.approved_by, adj.approved_at = "rejected", request.user, timezone.now()
        adj.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
        return Response(self.get_serializer(adj).data)


def _scope(request, qs, field="branch_id"):
    user = request.user
    qs = qs.filter(business_id=get_business(request).pk)
    bid = requested_branch_id(request)
    return qs.filter(**{field: bid}) if bid else qs


@api_view(["GET"])
def stock_overview(request):
    """Medicine-wise stock for the selected branch (or all): available, reserved-free, quarantine, expired, value and status."""
    if not (user_has_permission(request.user, "inventory", "view") or user_has_permission(request.user, "pos", "view")):
        raise PermissionDenied()
    business = get_business(request)
    today = timezone.localdate()
    meds = Medicine.objects.filter(business=business)
    p = request.query_params
    if p.get("search"):
        q = p["search"]
        meds = meds.filter(Q(name__icontains=q) | Q(generic_name__icontains=q) | Q(barcode__icontains=q) | Q(sku__icontains=q))
    if p.get("category"):
        meds = meds.filter(category_id=p["category"])
    batches = _scope(request, Batch.objects.filter(medicine__in=meds))
    agg = {r["medicine_id"]: r for r in batches.values("medicine_id").annotate(
        available=Sum("qty", filter=Q(status="active", expiry_date__gte=today)), expired=Sum("qty", filter=Q(expiry_date__lt=today)),
        quarantine=Sum("quarantine_qty"), value=Sum(F("qty") * F("purchase_rate")), mrp_value=Sum(F("qty") * F("mrp")), n=Count("id"))}
    rows = []
    for m in meds.select_related("category", "manufacturer"):
        a = agg.get(m.pk, {})
        avail = a.get("available") or 0
        state = "out" if avail <= 0 else "low" if avail <= m.min_stock else "ok"
        rows.append({"id": str(m.pk), "name": str(m), "sku": m.sku, "barcode": m.barcode, "category": m.category.name if m.category else "",
                     "manufacturer": m.manufacturer.name if m.manufacturer else "", "schedule": m.schedule, "rack": m.rack_location, "min_stock": m.min_stock,
                     "max_stock": m.max_stock, "available": avail, "expired": a.get("expired") or 0, "quarantine": a.get("quarantine") or 0,
                     "batches": a.get("n") or 0, "stock_value": q2(a.get("value")), "mrp_value": q2(a.get("mrp_value")), "state": state})
    if p.get("state"):
        rows = [r for r in rows if r["state"] == p["state"]]
    rows.sort(key=lambda r: r["name"].lower())
    if p.get("export") in ("xlsx", "csv", "pdf"):
        from common.export import export_response, tabulate_rows
        heads, matrix = tabulate_rows(rows)
        return export_response("Stock report", heads, matrix, p["export"])
    return Response({"count": len(rows), "results": rows})


@api_view(["GET"])
def inventory_dashboard(request):
    business = get_business(request)
    today = timezone.localdate()
    batches = _scope(request, Batch.objects.all())
    live = batches.filter(qty__gt=0)
    meds = Medicine.objects.filter(business=business, status="active")
    sellable = live.filter(status="active", expiry_date__gte=today)
    per_med = {r["medicine_id"]: r["s"] or 0 for r in sellable.values("medicine_id").annotate(s=Sum("qty"))}
    low = out = 0
    for m in meds.only("id", "min_stock"):
        q = per_med.get(m.pk, 0)
        if q <= 0:
            out += 1
        elif q <= m.min_stock:
            low += 1
    value = live.aggregate(p=Sum(F("qty") * F("purchase_rate")), m=Sum(F("qty") * F("mrp")))
    exp_val = batches.filter(expiry_date__lt=today).aggregate(v=Sum(F("qty") * F("purchase_rate")))["v"]
    return Response({
        "total_medicines": meds.count(), "total_units": live.aggregate(s=Sum("qty"))["s"] or 0, "low_stock": low, "out_of_stock": out,
        "near_expiry": live.filter(expiry_date__gte=today, expiry_date__lte=today + timedelta(days=business.near_expiry_days)).count(),
        "expired": batches.filter(expiry_date__lt=today).filter(Q(qty__gt=0) | Q(quarantine_qty__gt=0)).count(),
        "stock_value": q2(value["p"]), "selling_value": q2(value["m"]), "expired_value": q2(exp_val),
        "margin": q2(D(value["m"]) - D(value["p"])), "pending_adjustments": StockAdjustment.objects.filter(business=business, status="pending").count()})
