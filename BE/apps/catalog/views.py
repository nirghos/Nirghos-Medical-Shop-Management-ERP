from django.db.models import Sum
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.response import Response

from common.crud import make_serializer, make_viewset
from common.models import D
from .models import Category, Manufacturer, Medicine


class MedicineSerializer(make_serializer(Medicine)):
    stock = serializers.SerializerMethodField()
    restricted = serializers.BooleanField(read_only=True)

    def get_stock(self, obj):
        return getattr(obj, "_stock", None) if hasattr(obj, "_stock") else obj.batches.filter(is_deleted=False, status="active").aggregate(s=Sum("qty"))["s"] or 0

    def validate_barcode(self, v):
        return (v or "").strip()

    def validate_gst_rate(self, v):
        if v < 0 or v > 28:
            raise serializers.ValidationError("GST rate must be between 0 and 28.")
        return v

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if D(attrs.get("sale_price", 0)) > D(attrs.get("mrp", 0)) and D(attrs.get("mrp", 0)) > 0:
            raise serializers.ValidationError({"sale_price": "Sale price cannot exceed MRP."})
        if attrs.get("schedule") in ("H", "H1", "X"):
            attrs["prescription_required"] = True
        return attrs


class MedicineViewSet(make_viewset(Medicine, "medicines", search=("name", "generic_name", "brand", "sku", "barcode", "composition"),
                                   filters=["category", "manufacturer", "schedule", "status", "dosage_form", "prescription_required"],
                                   ordering=("name",), extra_modules=("pos", "inventory", "purchases", "batches", "prescriptions", "sales", "returns", "transfers", "barcode"))):
    serializer_class = MedicineSerializer

    @action(detail=False, methods=["get"], url_path="by-barcode")
    def by_barcode(self, request):
        code = (request.query_params.get("code") or "").strip()
        obj = self.get_queryset().filter(barcode=code).first() or self.get_queryset().filter(sku__iexact=code).first()
        if not obj:
            return Response({"success": False, "message": "No medicine with this barcode."}, status=404)
        return Response(self.get_serializer(obj).data)

    @action(detail=False, methods=["post"], url_path="import")
    def bulk_import(self, request):
        """Rows: [{name, sku, ...}] — duplicates (same sku) are skipped; returns created / skipped counts."""
        rows = request.data.get("rows") or []
        created, skipped, errors = 0, 0, []
        business = self._tenant_kwargs()["business"]
        for i, row in enumerate(rows[:2000], 1):
            if not row.get("name") or not row.get("sku"):
                errors.append(f"Row {i}: name and sku are required")
                continue
            if Medicine.all_objects.filter(business=business, sku__iexact=row["sku"]).exists():
                skipped += 1
                continue
            fields = {k: v for k, v in row.items() if k in {f.name for f in Medicine._meta.concrete_fields} and k not in ("id", "business", "category", "manufacturer")}
            Medicine.objects.create(business=business, **fields)
            created += 1
        return Response({"success": True, "created": created, "skipped": skipped, "errors": errors})


CategoryViewSet = make_viewset(Category, "medicines", search=("name",), filters=[], ordering=("name",), extra_modules=("inventory", "pos", "purchases"))
ManufacturerViewSet = make_viewset(Manufacturer, "medicines", search=("name", "gstin"), filters=[], ordering=("name",), extra_modules=("inventory", "purchases"))
