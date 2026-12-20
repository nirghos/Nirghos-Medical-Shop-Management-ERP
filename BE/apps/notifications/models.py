from django.conf import settings
from django.db import models

from common.models import TenantModel

KINDS = [("info", "Info"), ("stock", "Stock"), ("expiry", "Expiry"), ("payment", "Payment"), ("prescription", "Prescription"),
         ("approval", "Approval"), ("subscription", "Subscription"), ("system", "System")]


class Notification(TenantModel):
    """In-app notification. user = None -> everyone in the business (or branch) with access to the module."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE, related_name="notifications")
    branch = models.ForeignKey("businesses.Branch", null=True, blank=True, on_delete=models.CASCADE, related_name="+")
    module = models.CharField(max_length=20, blank=True)
    kind = models.CharField(max_length=15, choices=KINDS, default="info")
    title = models.CharField(max_length=150)
    message = models.CharField(max_length=500, blank=True)
    link = models.CharField(max_length=200, blank=True)
    is_read = models.BooleanField(default=False)
    read_by = models.JSONField(default=list, blank=True)  # user ids that read a broadcast notification

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title
