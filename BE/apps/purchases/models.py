import uuid

from django.conf import settings
from django.db import models

from common.constants import PAYMENT_METHODS
from common.models import MONEY, BranchModel
from common.validators import validate_file_size

PAY_STATUS = [("unpaid", "Unpaid"), ("partial", "Partly paid"), ("paid", "Paid")]


class PurchaseOrder(BranchModel):
    STATUS = [("draft", "Draft"), ("sent", "Sent"), ("received", "Received"), ("cancelled", "Cancelled")]
    po_no = models.CharField(max_length=20)
    supplier = models.ForeignKey("parties.Supplier", on_delete=models.PROTECT, related_name="orders")
    order_date = models.DateField()
    expected_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=STATUS, default="draft")
    total = models.DecimalField(**MONEY)
    note = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-order_date", "-created_at"]
        unique_together = [("business", "po_no")]


class PurchaseOrderItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="items")
    medicine = models.ForeignKey("catalog.Medicine", on_delete=models.PROTECT, related_name="+")
    qty = models.PositiveIntegerField(default=1)
    rate = models.DecimalField(**MONEY)


class PurchaseBill(BranchModel):
    STATUS = [("draft", "Draft"), ("pending", "Awaiting approval"), ("posted", "Posted"), ("cancelled", "Cancelled")]
    entry_no = models.CharField(max_length=20)
    supplier = models.ForeignKey("parties.Supplier", on_delete=models.PROTECT, related_name="bills")
    bill_no = models.CharField(max_length=40, help_text="Supplier's invoice number")
    bill_date = models.DateField()
    due_date = models.DateField(null=True, blank=True)
    order = models.ForeignKey(PurchaseOrder, null=True, blank=True, on_delete=models.SET_NULL, related_name="bills")
    subtotal = models.DecimalField(**MONEY)
    discount = models.DecimalField(**MONEY)
    taxable = models.DecimalField(**MONEY)
    tax = models.DecimalField(**MONEY)
    round_off = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    total = models.DecimalField(**MONEY)
    paid_amount = models.DecimalField(**MONEY)
    payment_mode = models.CharField(max_length=10, choices=PAYMENT_METHODS, default="credit")
    payment_status = models.CharField(max_length=8, choices=PAY_STATUS, default="unpaid")
    status = models.CharField(max_length=10, choices=STATUS, default="draft")
    attachment = models.FileField(upload_to="purchase-bills/%Y/%m/", null=True, blank=True, validators=[validate_file_size])
    note = models.CharField(max_length=255, blank=True)
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    posted_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    posted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-bill_date", "-created_at"]
        unique_together = [("business", "entry_no")]

    @property
    def due_amount(self):
        return self.total - self.paid_amount


class PurchaseItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    bill = models.ForeignKey(PurchaseBill, on_delete=models.CASCADE, related_name="items")
    medicine = models.ForeignKey("catalog.Medicine", on_delete=models.PROTECT, related_name="+")
    batch_no = models.CharField(max_length=40)
    mfg_date = models.DateField(null=True, blank=True)
    expiry_date = models.DateField()
    qty = models.PositiveIntegerField(default=1)
    free_qty = models.PositiveIntegerField(default=0)
    rate = models.DecimalField(**MONEY, help_text="Purchase rate per unit (excl. GST)")
    discount_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=12)
    mrp = models.DecimalField(**MONEY)
    sale_rate = models.DecimalField(**MONEY)
    scheme = models.CharField(max_length=60, blank=True)
    taxable = models.DecimalField(**MONEY)
    tax = models.DecimalField(**MONEY)
    total = models.DecimalField(**MONEY)
    batch = models.ForeignKey("inventory.Batch", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")


class PurchaseReturn(BranchModel):
    return_no = models.CharField(max_length=20)
    supplier = models.ForeignKey("parties.Supplier", on_delete=models.PROTECT, related_name="returns")
    return_date = models.DateField()
    reason = models.CharField(max_length=40, default="Expired Product")
    total = models.DecimalField(**MONEY)
    note = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-return_date", "-created_at"]
        unique_together = [("business", "return_no")]


class PurchaseReturnItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    purchase_return = models.ForeignKey(PurchaseReturn, on_delete=models.CASCADE, related_name="items")
    batch = models.ForeignKey("inventory.Batch", on_delete=models.PROTECT, related_name="+")
    qty = models.PositiveIntegerField(default=1)
    from_quarantine = models.BooleanField(default=False)
    rate = models.DecimalField(**MONEY)
    amount = models.DecimalField(**MONEY)
