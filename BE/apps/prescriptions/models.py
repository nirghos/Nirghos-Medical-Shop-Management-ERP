import uuid

from django.conf import settings
from django.db import models

from common.models import BranchModel
from common.validators import validate_file_size

RX_STATUS = [("pending", "Pending verification"), ("verified", "Verified"), ("rejected", "Rejected"), ("fulfilled", "Fully dispensed")]
VALIDITY_DAYS = 180


class Prescription(BranchModel):
    number = models.CharField(max_length=20)
    patient_name = models.CharField(max_length=150)
    patient_age = models.PositiveSmallIntegerField(null=True, blank=True)
    patient_gender = models.CharField(max_length=10, blank=True)
    patient_contact = models.CharField(max_length=20, blank=True)
    patient_address = models.CharField(max_length=255, blank=True)
    customer = models.ForeignKey("parties.Customer", null=True, blank=True, on_delete=models.SET_NULL, related_name="prescriptions")
    doctor = models.ForeignKey("parties.Doctor", null=True, blank=True, on_delete=models.SET_NULL, related_name="prescriptions")
    doctor_name = models.CharField(max_length=150, blank=True, help_text="If the doctor is not in the directory")
    doctor_registration_no = models.CharField(max_length=40, blank=True)
    prescription_date = models.DateField()
    file = models.FileField(upload_to="prescriptions/%Y/%m/", null=True, blank=True, validators=[validate_file_size])
    notes = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=10, choices=RX_STATUS, default="pending")
    verified_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    verified_at = models.DateTimeField(null=True, blank=True)
    reject_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-prescription_date", "-created_at"]
        unique_together = [("business", "number")]

    def __str__(self):
        return f"{self.number} · {self.patient_name}"


class PrescriptionItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    prescription = models.ForeignKey(Prescription, on_delete=models.CASCADE, related_name="items")
    medicine = models.ForeignKey("catalog.Medicine", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    medicine_name = models.CharField(max_length=200, blank=True)
    strength = models.CharField(max_length=60, blank=True)
    qty = models.PositiveIntegerField(default=1)
    dosage = models.CharField(max_length=120, blank=True)
    duration = models.CharField(max_length=60, blank=True)
    dispensed_qty = models.PositiveIntegerField(default=0)

    @property
    def remaining_qty(self):
        return max(self.qty - self.dispensed_qty, 0)
