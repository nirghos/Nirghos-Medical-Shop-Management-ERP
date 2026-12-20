from django.db import models

from common.constants import INDIAN_STATES, STATUS_CHOICES
from common.models import MONEY, TenantModel


class Supplier(TenantModel):
    name = models.CharField(max_length=150)
    company_name = models.CharField(max_length=200, blank=True)
    contact_person = models.CharField(max_length=120, blank=True)
    mobile = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    address = models.TextField(blank=True)
    state = models.CharField(max_length=60, blank=True, default="Gujarat")
    gstin = models.CharField(max_length=15, blank=True)
    drug_licence_no = models.CharField(max_length=60, blank=True)
    payment_terms = models.CharField(max_length=60, blank=True, default="30 days")
    opening_balance = models.DecimalField(**MONEY, help_text="Amount we owe at start (+) / advance paid (-)")
    bank_details = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="active")

    class Meta:
        ordering = ["name"]
        unique_together = [("business", "name")]

    def __str__(self):
        return self.name


class Customer(TenantModel):
    name = models.CharField(max_length=150)
    mobile = models.CharField(max_length=20, blank=True, db_index=True)
    email = models.EmailField(blank=True)
    address = models.TextField(blank=True)
    gstin = models.CharField(max_length=15, blank=True)
    dob = models.DateField(null=True, blank=True)
    credit_limit = models.DecimalField(**MONEY)
    opening_balance = models.DecimalField(**MONEY, help_text="Amount customer owes at start")
    loyalty_points = models.PositiveIntegerField(default=0)
    refill_reminder_consent = models.BooleanField(default=False, help_text="Customer agreed to refill reminders (DPDP consent)")
    marketing_consent = models.BooleanField(default=False)
    notes = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="active")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Doctor(TenantModel):
    name = models.CharField(max_length=150)
    registration_no = models.CharField(max_length=40, blank=True)
    qualification = models.CharField(max_length=120, blank=True)
    speciality = models.CharField(max_length=120, blank=True)
    clinic_name = models.CharField(max_length=150, blank=True)
    address = models.CharField(max_length=255, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    notes = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="active")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"Dr. {self.name}" if not self.name.lower().startswith("dr") else self.name
