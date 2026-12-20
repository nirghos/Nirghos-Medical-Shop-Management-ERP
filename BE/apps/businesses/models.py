import uuid

from django.db import models

from common.constants import STATUS_CHOICES
from common.models import BaseModel
from common.validators import validate_image_size

GST_SCHEMES = [("regular", "Regular (tax invoice)"), ("composition", "Composition (bill of supply)"), ("unregistered", "Not registered")]
STOCK_VALUATION = [("fifo", "FIFO"), ("weighted", "Weighted average"), ("last", "Last purchase rate")]


class Business(BaseModel):
    """Tenant: one pharmacy company (can own many branches). Every record in the ERP hangs off a business."""
    name = models.CharField(max_length=150)
    legal_name = models.CharField(max_length=200, blank=True)
    tagline = models.CharField(max_length=150, blank=True)
    logo = models.ImageField(upload_to="logos/", null=True, blank=True, validators=[validate_image_size])
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    website = models.CharField(max_length=150, blank=True)
    address = models.TextField(blank=True)
    city = models.CharField(max_length=80, blank=True)
    state = models.CharField(max_length=60, blank=True, default="Gujarat")
    pincode = models.CharField(max_length=10, blank=True)
    gstin = models.CharField(max_length=15, blank=True)
    drug_licence_no = models.CharField(max_length=60, blank=True, help_text="Drug licence number(s), e.g. 20B / 21B")
    drug_licence_expiry = models.DateField(null=True, blank=True)
    pan = models.CharField(max_length=10, blank=True)
    gst_scheme = models.CharField(max_length=15, choices=GST_SCHEMES, default="regular")
    currency = models.CharField(max_length=5, default="INR")
    currency_symbol = models.CharField(max_length=3, default="₹")
    timezone = models.CharField(max_length=40, default="Asia/Kolkata")
    language = models.CharField(max_length=10, default="en")
    date_format = models.CharField(max_length=20, default="DD-MM-YYYY")
    financial_year_start = models.PositiveSmallIntegerField(default=4, help_text="Month the financial year starts (4 = April)")
    invoice_prefix = models.CharField(max_length=10, blank=True, default="INV")
    invoice_footer = models.CharField(max_length=255, blank=True, default="Get well soon! Medicines once sold will not be taken back without a valid reason.")
    stock_valuation_method = models.CharField(max_length=10, choices=STOCK_VALUATION, default="weighted")
    near_expiry_days = models.PositiveSmallIntegerField(default=90, help_text="Batches expiring within this many days are 'near expiry'")
    block_near_expiry_days = models.PositiveSmallIntegerField(default=0, help_text="Refuse billing batches expiring within N days (0 = only expired are blocked)")
    allow_negative_stock = models.BooleanField(default=False)
    round_off_bills = models.BooleanField(default=True)
    max_discount_pct = models.DecimalField(max_digits=5, decimal_places=2, default=10, help_text="Cashiers above this need approval")
    prices_include_tax = models.BooleanField(default=True, help_text="MRP is inclusive of GST (always true for medicines in India)")
    notification_settings = models.JSONField(default=dict, blank=True)
    modules = models.JSONField(default=list, blank=True, help_text="Enabled modules (empty = all)")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="active")

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "businesses"

    def __str__(self):
        return self.name


class Branch(BaseModel):
    business = models.ForeignKey(Business, on_delete=models.PROTECT, related_name="branches")
    name = models.CharField(max_length=120)
    code = models.CharField(max_length=10)
    manager_name = models.CharField(max_length=120, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    address = models.TextField(blank=True)
    city = models.CharField(max_length=80, blank=True)
    state = models.CharField(max_length=60, blank=True, default="Gujarat")
    pincode = models.CharField(max_length=10, blank=True)
    gstin = models.CharField(max_length=15, blank=True)
    drug_licence_no = models.CharField(max_length=60, blank=True)
    drug_licence_expiry = models.DateField(null=True, blank=True)
    opening_time = models.TimeField(null=True, blank=True)
    closing_time = models.TimeField(null=True, blank=True)
    invoice_prefix = models.CharField(max_length=10, blank=True, help_text="Invoice series, e.g. AHM/ (defaults to branch code)")
    receipt_footer = models.CharField(max_length=255, blank=True)
    printer_width = models.CharField(max_length=4, choices=[("58", "58 mm"), ("80", "80 mm"), ("a4", "A4")], default="80")
    is_default = models.BooleanField(default=False)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="active")

    class Meta:
        ordering = ["-is_default", "name"]
        unique_together = [("business", "code")]
        verbose_name_plural = "branches"

    def __str__(self):
        return self.name
