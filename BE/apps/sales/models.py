import uuid

from django.conf import settings
from django.db import models

from common.constants import PAYMENT_METHODS
from common.models import MONEY, BranchModel


class SalesInvoice(BranchModel):
    STATUS = [("final", "Final"), ("cancelled", "Cancelled")]
    invoice_no = models.CharField(max_length=30)
    invoice_date = models.DateField()
    customer = models.ForeignKey("parties.Customer", null=True, blank=True, on_delete=models.SET_NULL, related_name="invoices")
    customer_name = models.CharField(max_length=150, blank=True, default="Walk-in customer")
    doctor = models.ForeignKey("parties.Doctor", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    prescription = models.ForeignKey("prescriptions.Prescription", null=True, blank=True, on_delete=models.SET_NULL, related_name="invoices")
    subtotal = models.DecimalField(**MONEY, help_text="Sum of MRP-rate lines before discount")
    discount = models.DecimalField(**MONEY)
    taxable = models.DecimalField(**MONEY)
    cgst = models.DecimalField(**MONEY)
    sgst = models.DecimalField(**MONEY)
    tax = models.DecimalField(**MONEY)
    round_off = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    total = models.DecimalField(**MONEY)
    paid_amount = models.DecimalField(**MONEY)
    due_amount = models.DecimalField(**MONEY)
    payment_mode = models.CharField(max_length=10, default="cash")
    status = models.CharField(max_length=10, choices=STATUS, default="final")
    cancel_reason = models.CharField(max_length=255, blank=True)
    cancelled_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    cancelled_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    note = models.CharField(max_length=255, blank=True)
    idempotency_key = models.CharField(max_length=64, blank=True, db_index=True)

    class Meta:
        ordering = ["-invoice_date", "-created_at"]
        unique_together = [("business", "invoice_no")]

    def __str__(self):
        return self.invoice_no


class SaleItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    invoice = models.ForeignKey(SalesInvoice, on_delete=models.CASCADE, related_name="items")
    medicine = models.ForeignKey("catalog.Medicine", on_delete=models.PROTECT, related_name="+")
    batch = models.ForeignKey("inventory.Batch", null=True, on_delete=models.PROTECT, related_name="sale_items")
    qty = models.PositiveIntegerField()
    returned_qty = models.PositiveIntegerField(default=0)
    mrp = models.DecimalField(**MONEY)
    rate = models.DecimalField(**MONEY, help_text="Selling price per unit, GST inclusive")
    discount_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=12)
    taxable = models.DecimalField(**MONEY)
    tax = models.DecimalField(**MONEY)
    total = models.DecimalField(**MONEY)
    cost_rate = models.DecimalField(**MONEY, help_text="Purchase rate of the batch (for profit)")


class SalePayment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    invoice = models.ForeignKey(SalesInvoice, on_delete=models.CASCADE, related_name="payments")
    mode = models.CharField(max_length=10, choices=PAYMENT_METHODS)
    amount = models.DecimalField(**MONEY)
    reference = models.CharField(max_length=60, blank=True)


class HeldBill(BranchModel):
    label = models.CharField(max_length=80, blank=True)
    customer_name = models.CharField(max_length=150, blank=True)
    payload = models.JSONField(default=dict)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-created_at"]


class SalesReturn(BranchModel):
    return_no = models.CharField(max_length=30)
    invoice = models.ForeignKey(SalesInvoice, on_delete=models.PROTECT, related_name="returns")
    return_date = models.DateField()
    reason = models.CharField(max_length=40, default="Customer Return")
    refund_amount = models.DecimalField(**MONEY)
    credit_adjusted = models.DecimalField(**MONEY, help_text="Part set against the invoice's unpaid balance")
    refund_mode = models.CharField(max_length=10, default="cash")
    note = models.CharField(max_length=255, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-return_date", "-created_at"]
        unique_together = [("business", "return_no")]


class SalesReturnItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sales_return = models.ForeignKey(SalesReturn, on_delete=models.CASCADE, related_name="items")
    sale_item = models.ForeignKey(SaleItem, on_delete=models.PROTECT, related_name="returns")
    qty = models.PositiveIntegerField()
    amount = models.DecimalField(**MONEY)


class ScheduleRegister(BranchModel):
    """Statutory register: Schedule H1 (3 years) and Schedule X (2 years) dispensing records."""
    schedule = models.CharField(max_length=3)
    date = models.DateField()
    invoice = models.ForeignKey(SalesInvoice, on_delete=models.PROTECT, related_name="register_entries")
    prescription = models.ForeignKey("prescriptions.Prescription", null=True, on_delete=models.SET_NULL, related_name="+")
    patient_name = models.CharField(max_length=150)
    patient_age = models.PositiveSmallIntegerField(null=True, blank=True)
    patient_address = models.CharField(max_length=255, blank=True)
    prescriber_name = models.CharField(max_length=150)
    prescriber_registration_no = models.CharField(max_length=40, blank=True)
    medicine = models.ForeignKey("catalog.Medicine", on_delete=models.PROTECT, related_name="+")
    batch_no = models.CharField(max_length=40)
    qty = models.PositiveIntegerField()
    dispensed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    cancelled = models.BooleanField(default=False)

    class Meta:
        ordering = ["-date", "-created_at"]
