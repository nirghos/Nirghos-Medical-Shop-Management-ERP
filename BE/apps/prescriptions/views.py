from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from common.crud import make_document_serializer, make_viewset
from common.utils import next_number
from .models import VALIDITY_DAYS, Prescription, PrescriptionItem


class PrescriptionSerializer(make_document_serializer(Prescription, PrescriptionItem, "prescription", read_only=("number", "status", "verified_by", "verified_at", "reject_reason"),
                                                      item_read_only=("dispensed_qty",))):
    verified_by_name = serializers.CharField(source="verified_by.username", read_only=True, default=None)
    expired = serializers.SerializerMethodField()

    def get_expired(self, obj):
        return (timezone.localdate() - obj.prescription_date).days > VALIDITY_DAYS

    def validate_prescription_date(self, v):
        if v > timezone.localdate():
            raise serializers.ValidationError("Prescription date cannot be in the future.")
        return v

    def to_representation(self, instance):
        data = super().to_representation(instance)
        for it, obj in zip(data.get("items", []), instance.items.all()):
            it["remaining_qty"] = obj.remaining_qty
        return data


class PrescriptionViewSet(make_viewset(Prescription, "prescriptions", search=("number", "patient_name", "patient_contact", "doctor_name", "doctor__name"),
                                       filters=["status", "doctor", "customer"], ordering=("-prescription_date",), prefetch=("items",),
                                       extra_modules=("pos", "sales"))):
    serializer_class = PrescriptionSerializer
    action_permissions = {"verify": "approve", "reject": "approve"}

    def perform_create(self, serializer):
        kw = self._tenant_kwargs(serializer)
        obj = serializer.save(number=next_number(Prescription, kw["business"], "number", "RX-"), **kw)
        self._audit("create", obj)

    def perform_update(self, serializer):
        if serializer.instance.status == "verified":
            raise ValidationError("A verified prescription cannot be edited. Reject it or add a new prescription.")
        super().perform_update(serializer)

    @action(detail=True, methods=["post"])
    def verify(self, request, pk=None):
        rx = self.get_object()
        if rx.status not in ("pending", "rejected"):
            raise ValidationError("Prescription is already " + rx.status + ".")
        if not (rx.doctor_id or rx.doctor_name):
            raise ValidationError("Add the prescribing doctor before verifying.")
        if not (rx.doctor_registration_no or (rx.doctor_id and rx.doctor.registration_no)):
            raise ValidationError("The doctor's registration number is required for verification.")
        rx.status, rx.verified_by, rx.verified_at, rx.reject_reason = "verified", request.user, timezone.now(), ""
        rx.save(update_fields=["status", "verified_by", "verified_at", "reject_reason", "updated_at"])
        self._audit("approve", rx, f"Prescription {rx.number} verified")
        return Response(self.get_serializer(rx).data)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        rx = self.get_object()
        if rx.status == "fulfilled":
            raise ValidationError("Fully dispensed prescriptions cannot be rejected.")
        rx.status, rx.verified_by, rx.verified_at = "rejected", request.user, timezone.now()
        rx.reject_reason = (request.data.get("reason") or "Rejected by pharmacist")[:255]
        rx.save(update_fields=["status", "verified_by", "verified_at", "reject_reason", "updated_at"])
        self._audit("update", rx, f"Prescription {rx.number} rejected")
        return Response(self.get_serializer(rx).data)

    @action(detail=True, methods=["get"])
    def dispensing(self, request, pk=None):
        from apps.sales.models import SaleItem
        rx = self.get_object()
        rows = SaleItem.objects.filter(invoice__prescription=rx, invoice__status="final").select_related("invoice", "medicine", "batch")
        return Response([{"date": r.invoice.invoice_date, "invoice_no": r.invoice.invoice_no, "medicine": str(r.medicine), "batch": r.batch.batch_no if r.batch else "",
                          "qty": r.qty} for r in rows])
