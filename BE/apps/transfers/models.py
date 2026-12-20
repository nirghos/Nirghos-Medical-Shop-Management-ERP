import uuid

from django.conf import settings
from django.db import models

from common.models import TenantModel


class StockTransfer(TenantModel):
    STATUS = [("in_transit", "In transit"), ("received", "Received"), ("cancelled", "Cancelled")]
    transfer_no = models.CharField(max_length=20)
    from_branch = models.ForeignKey("businesses.Branch", on_delete=models.PROTECT, related_name="transfers_out")
    to_branch = models.ForeignKey("businesses.Branch", on_delete=models.PROTECT, related_name="transfers_in")
    transfer_date = models.DateField()
    status = models.CharField(max_length=12, choices=STATUS, default="in_transit")
    note = models.CharField(max_length=255, blank=True)
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    received_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    received_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-transfer_date", "-created_at"]
        unique_together = [("business", "transfer_no")]


class StockTransferItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    transfer = models.ForeignKey(StockTransfer, on_delete=models.CASCADE, related_name="items")
    batch = models.ForeignKey("inventory.Batch", on_delete=models.PROTECT, related_name="+")
    qty = models.PositiveIntegerField()
    received_qty = models.PositiveIntegerField(default=0)
