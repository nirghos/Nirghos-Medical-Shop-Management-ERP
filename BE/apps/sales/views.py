from django.db import transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.audit.services import log_action
from apps.catalog.models import Medicine
from apps.inventory.models import Batch
from apps.inventory.services import move_stock
from common.crud import ExportMixin, ScopedSerializer, TenantScopedMixin, make_viewset
from common.models import D, q2
from common.permissions import user_has_permission
from common.utils import get_branch, get_business, next_number
from .models import HeldBill, SaleItem, SalePayment, SalesInvoice, SalesReturn, SalesReturnItem, ScheduleRegister
from .services import cancel_invoice, create_invoice


class SaleItemSerializer(serializers.ModelSerializer):
    medicine_name = serializers.CharField(source="medicine.name", read_only=True)
    strength = serializers.CharField(source="medicine.strength", read_only=True)
    schedule = serializers.CharField(source="medicine.schedule", read_only=True)
    hsn_code = serializers.CharField(source="medicine.hsn_code", read_only=True)
    batch_no = serializers.CharField(source="batch.batch_no", read_only=True)
    expiry_date = serializers.DateField(source="batch.expiry_date", read_only=True)

    class Meta:
        model = SaleItem
        exclude = ("invoice", "cost_rate")


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = SalePayment
        exclude = ("invoice",)


class InvoiceSerializer(ScopedSerializer):
    items = SaleItemSerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    cashier = serializers.CharField(source="created_by.username", read_only=True, default="")
    prescription_no = serializers.CharField(source="prescription.number", read_only=True, default="")
    doctor_name = serializers.CharField(source="doctor.name", read_only=True, default="")
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta:
        model = SalesInvoice
        exclude = ("is_deleted", "idempotency_key")


class InvoiceViewSet(TenantScopedMixin, ExportMixin, viewsets.ReadOnlyModelViewSet):
    queryset = SalesInvoice.objects.select_related("customer", "doctor", "prescription", "created_by", "branch").prefetch_related("items__medicine", "items__batch", "payments")
    serializer_class = InvoiceSerializer
    permission_module = "sales"
    extra_modules = ("pos", "returns", "gst")
    search_fields = ["invoice_no", "customer_name", "customer__mobile", "items__medicine__name"]
    filterset_fields = {"status": ["exact"], "customer": ["exact"], "payment_mode": ["exact"], "invoice_date": ["exact", "gte", "lte"], "created_by": ["exact"]}
    ordering_fields = "__all__"
    ordering = ["-invoice_date", "-created_at"]
    action_permissions = {"cancel": "view"}

    def get_queryset(self):
        return super().get_queryset().distinct()

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        if not (user_has_permission(request.user, "pos", "approve") or user_has_permission(request.user, "sales", "approve")):
            raise PermissionDenied("Cancelling a finalised invoice needs approval rights.")
        reason = (request.data.get("reason") or "").strip()
        if len(reason) < 3:
            raise ValidationError({"reason": "Give a reason for the cancellation."})
        inv = cancel_invoice(request, self.get_object(), reason)
        log_action(request, "update", inv, f"Invoice {inv.invoice_no} cancelled: {reason}")
        return Response(self.get_serializer(inv).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        qs = self.filter_queryset(self.get_queryset()).filter(status="final")
        a = qs.aggregate(total=Sum("total"), n=Count("id"), tax=Sum("tax"), due=Sum("due_amount"))
        return Response({"sales": q2(a["total"]), "invoices": a["n"], "tax": q2(a["tax"]), "due": q2(a["due"])})


@api_view(["POST"])
def pos_checkout(request):
    if not user_has_permission(request.user, "pos", "create"):
        raise PermissionDenied("You do not have permission to create bills.")
    branch = get_branch(request)
    inv = create_invoice(request, branch, request.data)
    log_action(request, "create", inv, f"Invoice {inv.invoice_no} ₹{inv.total}")
    inv = InvoiceViewSet.queryset.get(pk=inv.pk)
    return Response(InvoiceSerializer(inv, context={"request": request}).data, status=201)


@api_view(["GET"])
def pos_search(request):
    """Fast medicine lookup for billing: barcode / name / generic; returns FEFO-ordered sellable batches for this branch."""
    if not (user_has_permission(request.user, "pos", "view") or user_has_permission(request.user, "medicines", "view")):
        raise PermissionDenied()
    business, branch = get_business(request), get_branch(request, required=False)
    q = (request.query_params.get("q") or "").strip()
    meds = Medicine.objects.filter(business=business, status="active").select_related("category")
    if q:
        exact = meds.filter(Q(barcode=q) | Q(sku__iexact=q))
        meds = exact if exact.exists() else meds.filter(Q(name__icontains=q) | Q(generic_name__icontains=q) | Q(brand__icontains=q) | Q(composition__icontains=q))
    today = timezone.localdate()
    out = []
    for m in meds.order_by("name")[:25]:
        batches = Batch.objects.filter(business=business, branch=branch, medicine=m, status="active", qty__gt=0, expiry_date__gte=today).order_by("expiry_date")
        blist = [{"id": str(b.pk), "batch_no": b.batch_no, "expiry_date": b.expiry_date, "qty": b.qty, "mrp": b.mrp, "rate": min(D(b.sale_rate) or D(b.mrp), D(b.mrp)),
                  "near_expiry": b.days_to_expiry <= business.near_expiry_days, "rack": b.rack} for b in batches[:8]]
        out.append({"id": str(m.pk), "name": str(m), "generic_name": m.generic_name, "sku": m.sku, "barcode": m.barcode, "schedule": m.schedule,
                    "dosage_form": m.dosage_form, "restricted": m.restricted, "gst_rate": m.gst_rate, "mrp": m.mrp, "rack": m.rack_location, "available": sum(b["qty"] for b in blist) if len(blist) < 8
                    else batches.aggregate(s=Sum("qty"))["s"], "batches": blist, "cold_storage": m.cold_storage})
    return Response({"results": out})


class HeldSerializer(ScopedSerializer):
    class Meta:
        model = HeldBill
        exclude = ("is_deleted",)
        read_only_fields = ("business", "branch", "created_by", "created_at", "updated_at")


class HeldBillViewSet(make_viewset(HeldBill, "pos", search=("label", "customer_name"), filters=[], ordering=("-created_at",), serializer=HeldSerializer)):
    def perform_create(self, serializer):
        obj = serializer.save(created_by=self.request.user, **self._tenant_kwargs(serializer))
        self._audit("create", obj, "Bill put on hold")


class ReturnItemSerializer(serializers.ModelSerializer):
    medicine_name = serializers.CharField(source="sale_item.medicine.name", read_only=True)
    batch_no = serializers.CharField(source="sale_item.batch.batch_no", read_only=True)

    class Meta:
        model = SalesReturnItem
        exclude = ("sales_return",)


class SalesReturnSerializer(ScopedSerializer):
    items = ReturnItemSerializer(many=True, read_only=True)
    invoice_no = serializers.CharField(source="invoice.invoice_no", read_only=True)
    customer_name = serializers.CharField(source="invoice.customer_name", read_only=True)

    class Meta:
        model = SalesReturn
        exclude = ("is_deleted",)


class SalesReturnViewSet(TenantScopedMixin, ExportMixin, viewsets.ReadOnlyModelViewSet):
    queryset = SalesReturn.objects.select_related("invoice").prefetch_related("items__sale_item__medicine", "items__sale_item__batch")
    serializer_class = SalesReturnSerializer
    permission_module = "returns"
    extra_modules = ("sales",)
    search_fields = ["return_no", "invoice__invoice_no", "invoice__customer_name"]
    ordering_fields = "__all__"
    ordering = ["-return_date", "-created_at"]
    action_permissions = {"create_return": "create"}

    @action(detail=False, methods=["post"], url_path="create")
    @transaction.atomic
    def create_return(self, request):
        """Returned stock goes to QUARANTINE (never straight back to sellable stock) and must be inspected + released."""
        business = get_business(request)
        inv = SalesInvoice.objects.select_for_update().filter(business=business, pk=request.data.get("invoice"), status="final").first()
        if not inv:
            raise ValidationError({"invoice": "Choose a finalised invoice."})
        rows = request.data.get("items") or []
        if not rows:
            raise ValidationError("Choose the items to return.")
        ret = SalesReturn.objects.create(
            business=business, branch=inv.branch, return_no=next_number(SalesReturn, business, "return_no", "SR-"), invoice=inv,
            return_date=timezone.localdate(), reason=(request.data.get("reason") or "Customer Return")[:40], refund_mode=request.data.get("refund_mode") or "cash",
            note=(request.data.get("note") or "")[:255], refund_amount=0, credit_adjusted=0, created_by=request.user)
        total = D(0)
        for r in rows:
            item = SaleItem.objects.select_for_update().select_related("batch", "medicine").filter(invoice=inv, pk=r.get("sale_item")).first()
            qty = int(r.get("qty") or 0)
            if not item or qty <= 0:
                raise ValidationError("Invalid return line.")
            if qty > item.qty - item.returned_qty:
                raise ValidationError(f"Only {item.qty - item.returned_qty} of {item.medicine} can still be returned.")
            amount = q2(item.total * D(qty) / D(item.qty))
            batch = Batch.objects.select_for_update().get(pk=item.batch_id)
            move_stock(batch, qty, "sale_return", quarantine=True)
            item.returned_qty += qty
            item.save(update_fields=["returned_qty"])
            SalesReturnItem.objects.create(sales_return=ret, sale_item=item, qty=qty, amount=amount)
            total += amount
        adjusted = min(D(inv.due_amount), total)
        inv.due_amount = q2(D(inv.due_amount) - adjusted)
        inv.save(update_fields=["due_amount", "updated_at"])
        ret.refund_amount, ret.credit_adjusted = q2(total - adjusted), q2(adjusted)
        ret.save(update_fields=["refund_amount", "credit_adjusted", "updated_at"])
        log_action(request, "create", ret, f"Sales return {ret.return_no} for {inv.invoice_no}")
        return Response(self.get_serializer(ret).data, status=201)


class RegisterSerializer(ScopedSerializer):
    medicine_name = serializers.CharField(source="medicine.name", read_only=True)
    invoice_no = serializers.CharField(source="invoice.invoice_no", read_only=True)
    dispensed_by_name = serializers.CharField(source="dispensed_by.username", read_only=True, default="")

    class Meta:
        model = ScheduleRegister
        exclude = ("is_deleted",)


class RegisterViewSet(TenantScopedMixin, ExportMixin, viewsets.ReadOnlyModelViewSet):
    queryset = ScheduleRegister.objects.select_related("medicine", "invoice", "dispensed_by")
    serializer_class = RegisterSerializer
    permission_module = "compliance"
    search_fields = ["patient_name", "prescriber_name", "medicine__name", "batch_no", "invoice__invoice_no"]
    filterset_fields = {"schedule": ["exact"], "date": ["gte", "lte", "exact"], "medicine": ["exact"], "cancelled": ["exact"]}
    ordering_fields = "__all__"
    ordering = ["-date", "-created_at"]
