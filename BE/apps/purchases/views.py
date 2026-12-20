from datetime import date

from django.db import transaction
from django.db.models import Count, Sum
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.inventory.models import Batch
from apps.inventory.services import move_stock
from common.crud import ExportMixin, TenantScopedMixin, make_document_serializer, make_viewset
from common.models import D, q2
from common.utils import get_business, next_number
from .models import PurchaseBill, PurchaseItem, PurchaseOrder, PurchaseOrderItem, PurchaseReturn, PurchaseReturnItem


def line_amounts(it):
    gross = D(it.qty) * D(it.rate)
    taxable = q2(gross * (1 - D(it.discount_pct) / 100))
    tax = q2(taxable * D(it.gst_rate) / 100)
    return taxable, tax, taxable + tax


class BillSerializer(make_document_serializer(PurchaseBill, PurchaseItem, "bill", read_only=(
        "entry_no", "subtotal", "taxable", "tax", "total", "status", "payment_status", "posted_by", "posted_at", "requested_by", "round_off", "paid_amount"),
        item_read_only=("taxable", "tax", "total", "batch"))):
    due_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    def validate_items(self, items):
        items = super().validate_items(items)
        for i, it in enumerate(items, 1):
            if it.get("expiry_date") and it["expiry_date"] <= timezone.localdate():
                raise serializers.ValidationError(f"Line {i}: batch {it.get('batch_no')} is already expired - it cannot be purchased into stock.")
            if it.get("mfg_date") and it.get("expiry_date") and it["mfg_date"] >= it["expiry_date"]:
                raise serializers.ValidationError(f"Line {i}: expiry must be after the manufacturing date.")
            if D(it.get("rate")) <= 0:
                raise serializers.ValidationError(f"Line {i}: enter the purchase rate.")
        return items

    def after_items(self, bill):
        sub = disc = tax = D(0)
        for it in bill.items.all():
            it.taxable, it.tax, it.total = line_amounts(it)
            it.save(update_fields=["taxable", "tax", "total"])
            sub += D(it.qty) * D(it.rate)
            disc += D(it.qty) * D(it.rate) - it.taxable
            tax += it.tax
        total = sub - disc + tax
        rounded = total.quantize(D(1))
        bill.subtotal, bill.discount, bill.taxable, bill.tax = q2(sub), q2(disc), q2(sub - disc), q2(tax)
        bill.round_off, bill.total = q2(rounded - total), q2(rounded)
        bill.save(update_fields=["subtotal", "discount", "taxable", "tax", "round_off", "total", "updated_at"])


class PurchaseBillViewSet(make_viewset(PurchaseBill, "purchases", search=("entry_no", "bill_no", "supplier__name"),
                                       filters=["supplier", "status", "payment_status", "bill_date"], ordering=("-bill_date",), prefetch=("items",))):
    serializer_class = BillSerializer
    action_permissions = {"post_bill": "approve", "cancel": "approve", "submit": "edit", "summary": "view"}

    def perform_create(self, serializer):
        kw = self._tenant_kwargs(serializer)
        bill = serializer.save(entry_no=next_number(PurchaseBill, kw["business"], "entry_no", "PB-"), requested_by=self.request.user, **kw)
        self._audit("create", bill)

    def perform_update(self, serializer):
        if serializer.instance.status in ("posted", "cancelled"):
            raise ValidationError("A posted purchase bill cannot be edited. Cancel it or enter a purchase return.")
        super().perform_update(serializer)

    def perform_destroy(self, instance):
        if instance.status == "posted":
            raise ValidationError("A posted purchase bill cannot be deleted. Cancel it instead.")
        super().perform_destroy(instance)

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        bill = self.get_object()
        if bill.status != "draft":
            raise ValidationError("Only draft bills can be submitted.")
        bill.status = "pending"
        bill.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(bill).data)

    @action(detail=True, methods=["post"], url_path="post")
    @transaction.atomic
    def post_bill(self, request, pk=None):
        """Posting creates / tops-up batches and writes the stock ledger (batch-wise stock increases automatically)."""
        bill = PurchaseBill.objects.select_for_update().get(pk=self.get_object().pk)
        if bill.status not in ("draft", "pending"):
            raise ValidationError("This bill is already " + bill.status + ".")
        if not bill.supplier.drug_licence_no:
            raise ValidationError("Supplier has no drug licence number on record - add it before posting (purchase compliance).")
        items = list(bill.items.select_related("medicine"))
        if not items:
            raise ValidationError("Add at least one line item.")
        for it in items:
            batch, created = Batch.objects.select_for_update().get_or_create(
                business=bill.business, branch=bill.branch, medicine=it.medicine, batch_no=it.batch_no.strip().upper(),
                defaults=dict(mfg_date=it.mfg_date, expiry_date=it.expiry_date, mrp=it.mrp, purchase_rate=it.rate, sale_rate=it.sale_rate or it.mrp,
                              supplier=bill.supplier, rack=it.medicine.rack_location))
            if not created and batch.expiry_date != it.expiry_date:
                raise ValidationError(f"Batch {batch.batch_no} of {it.medicine} already exists with expiry {batch.expiry_date:%m/%Y} - check the batch number.")
            if not created:
                batch.mrp, batch.purchase_rate, batch.sale_rate = it.mrp, it.rate, it.sale_rate or it.mrp
                batch.save(update_fields=["mrp", "purchase_rate", "sale_rate", "updated_at"])
            move_stock(batch, it.qty + it.free_qty, "purchase", ref_no=bill.entry_no, note=f"{bill.supplier} · inv {bill.bill_no}", user=request.user)
            it.batch = batch
            it.save(update_fields=["batch"])
            m = it.medicine  # keep the master's latest prices
            m.mrp, m.purchase_price, m.sale_price = it.mrp, it.rate, it.sale_rate or it.mrp
            m.save(update_fields=["mrp", "purchase_price", "sale_price", "updated_at"])
        bill.status, bill.posted_by, bill.posted_at = "posted", request.user, timezone.now()
        paid = D(request.data.get("paid_amount") or 0)
        if paid:
            if paid > bill.total:
                raise ValidationError({"paid_amount": "Cannot exceed the bill total."})
            from apps.finance.models import Payment
            Payment.objects.create(business=bill.business, branch=bill.branch, direction="out", supplier=bill.supplier, date=bill.bill_date, amount=paid,
                                   mode=request.data.get("payment_mode") or "cash", reference=bill.entry_no, note=f"Paid on purchase {bill.bill_no}")
            bill.paid_amount = paid
        bill.payment_status = "paid" if bill.paid_amount >= bill.total else "partial" if bill.paid_amount else "unpaid"
        bill.save()
        self._audit("approve", bill, f"Purchase {bill.entry_no} posted")
        return Response(self.get_serializer(bill).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def cancel(self, request, pk=None):
        bill = PurchaseBill.objects.select_for_update().get(pk=self.get_object().pk)
        if bill.status == "cancelled":
            raise ValidationError("Already cancelled.")
        if bill.status == "posted":
            for it in bill.items.select_related("batch"):
                if it.batch_id:
                    b = Batch.objects.select_for_update().select_related("medicine").get(pk=it.batch_id)
                    move_stock(b, -(it.qty + it.free_qty), "purchase_return", ref_no=bill.entry_no, note="Purchase bill cancelled", user=request.user)
        bill.status = "cancelled"
        bill.save(update_fields=["status", "updated_at"])
        self._audit("update", bill, f"Purchase {bill.entry_no} cancelled")
        return Response(self.get_serializer(bill).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        qs = self.get_queryset().filter(status="posted")
        month = qs.filter(bill_date__gte=date.today().replace(day=1))
        agg = qs.aggregate(total=Sum("total"), paid=Sum("paid_amount"), n=Count("id"))
        return Response({"total_purchase": q2(agg["total"]), "paid": q2(agg["paid"]), "unpaid": q2(D(agg["total"]) - D(agg["paid"])), "bills": agg["n"],
                         "this_month": q2(month.aggregate(s=Sum("total"))["s"]), "pending_approval": self.get_queryset().filter(status="pending").count()})


class POSerializer(make_document_serializer(PurchaseOrder, PurchaseOrderItem, "order", read_only=("po_no", "total"))):
    def after_items(self, order):
        order.total = q2(sum((D(i.qty) * D(i.rate) for i in order.items.all()), D(0)))
        order.save(update_fields=["total", "updated_at"])


class PurchaseOrderViewSet(make_viewset(PurchaseOrder, "purchases", search=("po_no", "supplier__name"), filters=["supplier", "status"], ordering=("-order_date",),
                                        prefetch=("items",))):
    serializer_class = POSerializer

    def perform_create(self, serializer):
        kw = self._tenant_kwargs(serializer)
        serializer.save(po_no=next_number(PurchaseOrder, kw["business"], "po_no", "PO-"), **kw)


class PurchaseReturnSerializer(make_document_serializer(PurchaseReturn, PurchaseReturnItem, "purchase_return", read_only=("return_no", "total"),
                                                        item_read_only=("rate", "amount"))):
    pass


class PurchaseReturnViewSet(TenantScopedMixin, ExportMixin, viewsets.ModelViewSet):
    queryset = PurchaseReturn.objects.select_related("supplier").prefetch_related("items")
    serializer_class = PurchaseReturnSerializer
    permission_module = "returns"
    extra_modules = ("purchases",)
    search_fields = ["return_no", "supplier__name"]
    filterset_fields = ["supplier"]
    ordering_fields = "__all__"
    ordering = ["-return_date"]
    http_method_names = ["get", "post", "head", "options"]

    @transaction.atomic
    def perform_create(self, serializer):
        kw = self._tenant_kwargs(serializer)
        items = serializer.validated_data.pop("items", [])
        if not items:
            raise ValidationError("Choose at least one batch to return.")
        ret = serializer.save(return_no=next_number(PurchaseReturn, kw["business"], "return_no", "PR-"), total=0, **kw)
        total = D(0)
        for it in items:
            b = Batch.objects.select_for_update().select_related("medicine").get(pk=it["batch"].pk, business=kw["business"])
            qty = int(it["qty"])
            if it.get("from_quarantine"):
                move_stock(b, -qty, "purchase_return", quarantine=True)
            else:
                move_stock(b, -qty, "purchase_return", ref_no=ret.return_no, note=ret.reason, user=self.request.user)
            amount = q2(D(qty) * D(b.purchase_rate) * (1 + D(b.medicine.gst_rate) / 100))
            PurchaseReturnItem.objects.create(purchase_return=ret, batch=b, qty=qty, from_quarantine=bool(it.get("from_quarantine")), rate=b.purchase_rate, amount=amount)
            total += amount
        ret.total = q2(total)
        ret.save(update_fields=["total", "updated_at"])
        self._audit("create", ret)
