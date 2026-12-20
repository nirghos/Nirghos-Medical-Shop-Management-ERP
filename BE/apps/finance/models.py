from django.db import models

from common.constants import PAYMENT_METHODS
from common.models import MONEY, BranchModel, TenantModel


class Payment(BranchModel):
    """Money received from a customer (in) or paid to a supplier (out)."""
    DIRECTION = [("in", "Received"), ("out", "Paid")]
    direction = models.CharField(max_length=3, choices=DIRECTION)
    supplier = models.ForeignKey("parties.Supplier", null=True, blank=True, on_delete=models.PROTECT, related_name="payments")
    customer = models.ForeignKey("parties.Customer", null=True, blank=True, on_delete=models.PROTECT, related_name="payments")
    date = models.DateField()
    amount = models.DecimalField(**MONEY)
    mode = models.CharField(max_length=10, choices=PAYMENT_METHODS + [("cheque", "Cheque")], default="cash")
    reference = models.CharField(max_length=60, blank=True)
    note = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-date", "-created_at"]


class ExpenseCategory(TenantModel):
    name = models.CharField(max_length=100)

    class Meta:
        ordering = ["name"]
        unique_together = [("business", "name")]
        verbose_name_plural = "expense categories"

    def __str__(self):
        return self.name


class Expense(BranchModel):
    category = models.ForeignKey(ExpenseCategory, on_delete=models.PROTECT, related_name="expenses")
    date = models.DateField()
    amount = models.DecimalField(**MONEY)
    mode = models.CharField(max_length=10, choices=PAYMENT_METHODS, default="cash")
    payee = models.CharField(max_length=120, blank=True)
    reference = models.CharField(max_length=60, blank=True)
    note = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-date", "-created_at"]
