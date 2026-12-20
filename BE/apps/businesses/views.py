from rest_framework import serializers, viewsets
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.audit.services import log_action
from common.crud import ExportMixin, TenantScopedMixin
from common.permissions import user_has_permission
from common.utils import get_business
from .models import Branch, Business


class BusinessSerializer(serializers.ModelSerializer):
    class Meta:
        model = Business
        exclude = ["is_deleted"]
        read_only_fields = ["status", "created_at", "updated_at"]


@api_view(["GET", "PATCH"])
def business_settings(request):
    """Business profile + general / POS / notification settings (singleton per tenant)."""
    business = get_business(request)
    if request.method == "GET":
        if not (user_has_permission(request.user, "settings", "view") or user_has_permission(request.user, "dashboard", "view") or user_has_permission(request.user, "pos", "view") or user_has_permission(request.user, "sales", "view")):
            raise PermissionDenied()
        return Response(BusinessSerializer(business, context={"request": request}).data)
    if not user_has_permission(request.user, "settings", "edit"):
        raise PermissionDenied("You do not have permission to change settings.")
    ser = BusinessSerializer(business, data=request.data, partial=True, context={"request": request})
    ser.is_valid(raise_exception=True)
    ser.save()
    log_action(request, "update", business, "Business settings updated")
    return Response(ser.data)


class BranchSerializer(serializers.ModelSerializer):
    class Meta:
        model = Branch
        exclude = ["is_deleted"]
        read_only_fields = ["business", "created_at", "updated_at"]

    def validate_code(self, v):
        v = (v or "").strip().upper()
        if not v.isalnum():
            raise serializers.ValidationError("Use letters and digits only (e.g. AHM1).")
        return v

    def validate(self, attrs):
        request = self.context["request"]
        business = get_business(request)
        code = attrs.get("code")
        if code:
            qs = Branch.all_objects.filter(business=business, code__iexact=code)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError({"code": "Branch code already used."})
        return attrs


class BranchViewSet(TenantScopedMixin, ExportMixin, viewsets.ModelViewSet):
    queryset = Branch.objects.all()
    serializer_class = BranchSerializer
    permission_module = "branches"
    extra_modules = ("dashboard", "pos", "sales", "inventory", "purchases", "reports", "users", "hr", "transfers")
    branch_scoped = False
    search_fields = ["name", "code", "city", "phone"]
    filterset_fields = ["status", "city", "is_default"]
    ordering_fields = "__all__"
    ordering = ["-is_default", "name"]

    def get_queryset(self):
        qs = super().get_queryset()
        from common.utils import branch_locked
        if branch_locked(self.request.user):
            qs = qs.filter(pk=self.request.user.branch_id)
        return qs

    def perform_create(self, serializer):
        business = get_business(self.request)
        from apps.saas.limits import check_limit
        check_limit(business, "branches")
        first = not Branch.objects.filter(business=business).exists()
        obj = serializer.save(business=business, is_default=serializer.validated_data.get("is_default") or first)
        if obj.is_default:
            Branch.objects.filter(business=business).exclude(pk=obj.pk).update(is_default=False)
        self._audit("create", obj)

    def perform_update(self, serializer):
        obj = serializer.save()
        if obj.is_default:
            Branch.objects.filter(business=obj.business).exclude(pk=obj.pk).update(is_default=False)
        self._audit("update", obj)

    def perform_destroy(self, instance):
        from apps.sales.models import SalesInvoice
        if SalesInvoice.all_objects.filter(branch=instance).exists():
            raise ValidationError("This branch has invoices - mark it inactive instead of deleting.")
        super().perform_destroy(instance)
