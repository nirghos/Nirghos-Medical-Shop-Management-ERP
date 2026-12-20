from django.conf import settings
from django.db import models
from django.utils import timezone

from common.models import MONEY, BranchModel

BATCH_STATUS = [("active", "Active"), ("quarantine", "Quarantine"), ("recalled", "Recalled")]
TXN_TYPES = [("opening", "Opening stock"), ("purchase", "Purchase"), ("sale", "Sale"), ("sale_return", "Sales return"), ("purchase_return", "Purchase return"),
             ("adjustment", "Adjustment"), ("transfer_out", "Transfer out"), ("transfer_in", "Transfer in"), ("cancel", "Invoice cancelled"),
             ("release", "Released from quarantine"), ("write_off", "Write-off")]


class Batch(BranchModel):
    """One purchased lot of a medicine at one branch. All sellable stock lives here (batch-wise inventory, FEFO)."""
    medicine = models.ForeignKey("catalog.Medicine", on_delete=models.PROTECT, related_name="batches")
    batch_no = models.CharField(max_length=40)
    mfg_date = models.DateField(null=True, blank=True)
    expiry_date = models.DateField()
    qty = models.IntegerField(default=0, help_text="Sellable quantity")
    quarantine_qty = models.IntegerField(default=0, help_text="Returned / held for inspection - never sellable")
    mrp = models.DecimalField(**MONEY)
    purchase_rate = models.DecimalField(**MONEY)
    sale_rate = models.DecimalField(**MONEY)
    supplier = models.ForeignKey("parties.Supplier", null=True, blank=True, on_delete=models.SET_NULL, related_name="batches")
    rack = models.CharField(max_length=40, blank=True)
    status = models.CharField(max_length=12, choices=BATCH_STATUS, default="active")
    note = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["expiry_date", "created_at"]
        unique_together = [("business", "branch", "medicine", "batch_no")]
        indexes = [models.Index(fields=["branch", "medicine", "expiry_date"])]
        verbose_name_plural = "batches"

    def __str__(self):
        return f"{self.medicine} · {self.batch_no}"

    @property
    def is_expired(self):
        return self.expiry_date < timezone.localdate()

    @property
    def days_to_expiry(self):
        return (self.expiry_date - timezone.localdate()).days

    @property
    def sellable(self):
        return self.status == "active" and not self.is_expired and self.qty > 0


class StockLedger(BranchModel):
    """Append-only movement log: every change of every batch."""
    medicine = models.ForeignKey("catalog.Medicine", on_delete=models.PROTECT, related_name="ledger")
    batch = models.ForeignKey(Batch, null=True, on_delete=models.SET_NULL, related_name="ledger")
    txn_type = models.CharField(max_length=16, choices=TXN_TYPES)
    qty_in = models.IntegerField(default=0)
    qty_out = models.IntegerField(default=0)
    balance = models.IntegerField(default=0, help_text="Batch sellable balance after this entry")
    rate = models.DecimalField(**MONEY)
    ref_no = models.CharField(max_length=40, blank=True)
    note = models.CharField(max_length=255, blank=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-created_at"]


class StockAdjustment(BranchModel):
    ADJ_STATUS = [("pending", "Pending approval"), ("approved", "Approved"), ("rejected", "Rejected")]
    REASONS = [("count", "Physical count difference"), ("damaged", "Damaged"), ("expired", "Expired - write off"), ("theft", "Lost / theft"), ("other", "Other")]
    batch = models.ForeignKey(Batch, on_delete=models.PROTECT, related_name="adjustments")
    system_qty = models.IntegerField(default=0)
    new_qty = models.IntegerField(default=0)
    reason = models.CharField(max_length=12, choices=REASONS, default="count")
    note = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=10, choices=ADJ_STATUS, default="pending")
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def difference(self):
        return self.new_qty - self.system_qty
