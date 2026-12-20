from django.db import models

from common.constants import DOSAGE_FORMS, SCHEDULES, STATUS_CHOICES
from common.models import MONEY, TenantModel


class Category(TenantModel):
    name = models.CharField(max_length=100)
    description = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["name"]
        unique_together = [("business", "name")]
        verbose_name_plural = "categories"

    def __str__(self):
        return self.name


class Manufacturer(TenantModel):
    name = models.CharField(max_length=150)
    address = models.CharField(max_length=255, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    gstin = models.CharField(max_length=15, blank=True)

    class Meta:
        ordering = ["name"]
        unique_together = [("business", "name")]

    def __str__(self):
        return self.name


class Medicine(TenantModel):
    name = models.CharField(max_length=200)
    sku = models.CharField(max_length=40, help_text="Medicine code")
    generic_name = models.CharField(max_length=200, blank=True)
    brand = models.CharField(max_length=120, blank=True)
    composition = models.CharField(max_length=300, blank=True)
    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL, related_name="medicines")
    manufacturer = models.ForeignKey(Manufacturer, null=True, blank=True, on_delete=models.SET_NULL, related_name="medicines")
    strength = models.CharField(max_length=60, blank=True)
    dosage_form = models.CharField(max_length=30, choices=[(f, f) for f in DOSAGE_FORMS], default="Tablet")
    barcode = models.CharField(max_length=60, blank=True, db_index=True)
    hsn_code = models.CharField(max_length=10, blank=True, default="3004")
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=12)
    purchase_unit = models.CharField(max_length=20, default="Box")
    sale_unit = models.CharField(max_length=20, default="Strip")
    units_per_pack = models.PositiveIntegerField(default=10, help_text="Sale units per purchase unit")
    mrp = models.DecimalField(**MONEY)
    purchase_price = models.DecimalField(**MONEY)
    sale_price = models.DecimalField(**MONEY)
    schedule = models.CharField(max_length=5, choices=SCHEDULES, default="none", help_text="Must come from the verified drug master")
    prescription_required = models.BooleanField(default=False)
    cold_storage = models.BooleanField(default=False)
    batch_tracking = models.BooleanField(default=True)
    expiry_tracking = models.BooleanField(default=True)
    min_stock = models.PositiveIntegerField(default=10)
    max_stock = models.PositiveIntegerField(default=500)
    rack_location = models.CharField(max_length=40, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="active")

    class Meta:
        ordering = ["name"]
        unique_together = [("business", "sku")]

    def __str__(self):
        return f"{self.name} {self.strength}".strip()

    @property
    def restricted(self):
        """Needs a verified prescription before it may be sold."""
        return self.schedule in ("H", "H1", "X") or self.prescription_required
