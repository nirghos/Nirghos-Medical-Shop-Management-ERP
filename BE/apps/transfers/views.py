from django.db import transaction
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.businesses.models import Branch
from apps.inventory.models import Batch
from apps.inventory.services import move_stock
from common.crud import ExportMixin, ScopedSerializer, TenantScopedMixin
from common.utils import get_business, next_number
from .models import StockTransfer, StockTransferItem


class ItemSerializer(serializers.ModelSerializer):
    medicine_name = serializers.CharField(source="batch.medicine.name", read_only=True)
    batch_no = serializers.CharField(source="batch.batch_no", read_only=True)
    expiry_date = serializers.DateField(source="batch.expiry_date", read_only=True)

    class Meta:
        model = StockTransferItem
        exclude = ("transfer",)
        read_only_fields = ("received_qty",)


class TransferSerializer(ScopedSerializer):
    items = ItemSerializer(many=True)
    from_branch_name = serializers.CharField(source="from_branch.name", read_only=True)
    to_branch_name = serializers.CharField(source="to_branch.name", read_only=True)

    class Meta:
        model = StockTransfer
        exclude = ("is_deleted",)
        read_only_fields = ("business", "transfer_no", "status", "requested_by", "received_by", "received_at", "created_at", "updated_at")


class TransferViewSet(TenantScopedMixin, ExportMixin, viewsets.ModelViewSet):
    queryset = StockTransfer.objects.select_related("from_branch", "to_branch").prefetch_related("items__batch__medicine")
    serializer_class = TransferSerializer
    permission_module = "transfers"
    branch_scoped = False
    search_fields = ["transfer_no", "from_branch__name", "to_branch__name"]
    filterset_fields = ["status", "from_branch", "to_branch"]
    ordering_fields = "__all__"
    ordering = ["-transfer_date"]
    http_method_names = ["get", "post", "head", "options"]
    action_permissions = {"receive": "edit", "cancel": "approve"}

    @transaction.atomic
    def perform_create(self, serializer):
        business = get_business(self.request)
        items = serializer.validated_data.pop("items", [])
        src, dst = serializer.validated_data["from_branch"], serializer.validated_data["to_branch"]
        if src.pk == dst.pk:
            raise ValidationError("Choose two different branches.")
        if not items:
            raise ValidationError("Choose at least one batch.")
        t = serializer.save(business=business, transfer_no=next_number(StockTransfer, business, "transfer_no", "ST-"), requested_by=self.request.user)
        for it in items:
            b = Batch.objects.select_for_update().select_related("medicine").get(pk=it["batch"].pk, business=business, branch=src)
            if b.is_expired or b.status != "active":
                raise ValidationError(f"Batch {b.batch_no} of {b.medicine} cannot be transferred (expired / quarantined / recalled).")
            move_stock(b, -it["qty"], "transfer_out", ref_no=t.transfer_no, note=f"To {dst.name}", user=self.request.user)
            StockTransferItem.objects.create(transfer=t, batch=b, qty=it["qty"])
        self._audit("create", t)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def receive(self, request, pk=None):
        t = StockTransfer.objects.select_for_update().get(pk=self.get_object().pk)
        if t.status != "in_transit":
            raise ValidationError("Transfer is already " + t.status + ".")
        received = {str(r.get("item")): int(r.get("received_qty", 0)) for r in (request.data.get("items") or [])}
        for it in t.items.select_related("batch__medicine"):
            qty = received.get(str(it.pk), it.qty)
            if qty < 0 or qty > it.qty:
                raise ValidationError(f"Received quantity of {it.batch.medicine} must be between 0 and {it.qty}.")
            src = it.batch
            dst, _ = Batch.objects.select_for_update().get_or_create(
                business=t.business, branch=t.to_branch, medicine=src.medicine, batch_no=src.batch_no,
                defaults=dict(mfg_date=src.mfg_date, expiry_date=src.expiry_date, mrp=src.mrp, purchase_rate=src.purchase_rate, sale_rate=src.sale_rate, supplier=src.supplier))
            if qty:
                move_stock(dst, qty, "transfer_in", ref_no=t.transfer_no, note=f"From {t.from_branch.name}", user=request.user)
            if qty < it.qty:  # shortfall goes back to the source branch's quarantine for investigation
                move_stock(Batch.objects.select_for_update().select_related("medicine").get(pk=src.pk), it.qty - qty, "transfer_in", quarantine=True)
            it.received_qty = qty
            it.save(update_fields=["received_qty"])
        t.status, t.received_by, t.received_at = "received", request.user, timezone.now()
        t.save(update_fields=["status", "received_by", "received_at", "updated_at"])
        self._audit("update", t, f"Transfer {t.transfer_no} received")
        return Response(self.get_serializer(t).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def cancel(self, request, pk=None):
        t = StockTransfer.objects.select_for_update().get(pk=self.get_object().pk)
        if t.status != "in_transit":
            raise ValidationError("Only in-transit transfers can be cancelled.")
        for it in t.items.select_related("batch__medicine"):
            move_stock(Batch.objects.select_for_update().select_related("medicine").get(pk=it.batch_id), it.qty, "transfer_in", ref_no=t.transfer_no, note="Transfer cancelled", user=request.user)
        t.status = "cancelled"
        t.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(t).data)
