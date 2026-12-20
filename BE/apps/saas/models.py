from django.db import models

from common.models import MONEY, BaseModel


class Plan(BaseModel):
    name = models.CharField(max_length=60, unique=True)
    monthly_price = models.DecimalField(**MONEY)
    yearly_price = models.DecimalField(**MONEY)
    max_branches = models.PositiveIntegerField(default=1)
    max_users = models.PositiveIntegerField(default=2)
    features = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["monthly_price"]

    def __str__(self):
        return self.name


class Subscription(BaseModel):
    STATUS = [("trial", "Trial"), ("active", "Active"), ("grace", "Grace period"), ("expired", "Expired"), ("cancelled", "Cancelled")]
    business = models.OneToOneField("businesses.Business", on_delete=models.CASCADE, related_name="subscription")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="subscriptions")
    status = models.CharField(max_length=10, choices=STATUS, default="trial")
    billing_cycle = models.CharField(max_length=8, choices=[("monthly", "Monthly"), ("yearly", "Yearly")], default="monthly")
    start_date = models.DateField()
    end_date = models.DateField()
    auto_renew = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.business} · {self.plan}"
