import uuid

from django.contrib.auth.models import AbstractUser
from django.db import models

from common.constants import HOME_PAGES, STATUS_CHOICES
from common.models import TenantModel
from common.validators import validate_image_size


class Role(TenantModel):
    name = models.CharField(max_length=100)
    description = models.CharField(max_length=255, blank=True)
    home_page = models.CharField(max_length=20, choices=HOME_PAGES, default="dashboard")
    is_admin = models.BooleanField(default=False, help_text="Full access inside the business (owner)")
    is_system = models.BooleanField(default=False)
    # {"orders": ["view","create"], "reports": ["view","export"]}
    permissions = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["name"]
        unique_together = [("business", "name")]

    def __str__(self):
        return self.name


class User(AbstractUser):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    business = models.ForeignKey("businesses.Business", null=True, blank=True, on_delete=models.PROTECT, related_name="users")
    branch = models.ForeignKey("businesses.Branch", null=True, blank=True, on_delete=models.SET_NULL, related_name="users",
                               help_text="Empty = all branches")
    role = models.ForeignKey(Role, null=True, blank=True, on_delete=models.SET_NULL, related_name="users")
    mobile = models.CharField(max_length=20, blank=True)
    pin = models.CharField(max_length=128, blank=True, help_text="Hashed 4-6 digit POS quick PIN")
    profile_photo = models.ImageField(upload_to="profiles/", null=True, blank=True, validators=[validate_image_size])
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="active")
    failed_login_attempts = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    is_deleted = models.BooleanField(default=False)

    REQUIRED_FIELDS = ["email"]

    class Meta:
        ordering = ["first_name", "username"]

    def __str__(self):
        return self.get_full_name() or self.username

    @property
    def full_name(self):
        return self.get_full_name() or self.username

    @property
    def home_page(self):
        if self.is_superuser:
            return "dashboard"
        return self.role.home_page if self.role_id else "dashboard"
