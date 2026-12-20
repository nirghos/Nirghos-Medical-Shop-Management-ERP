from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password
from rest_framework import viewsets
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from common.constants import ACTIONS, MODULE_LABELS, MODULES
from common.crud import ExportMixin, TenantScopedMixin, make_viewset
from .models import Role
from .serializers import RoleSerializer, UserSerializer

User = get_user_model()


class UserViewSet(TenantScopedMixin, ExportMixin, viewsets.ModelViewSet):
    queryset = User.objects.filter(is_deleted=False, is_superuser=False).select_related("role", "branch")
    serializer_class = UserSerializer
    permission_module = "users"
    branch_scoped = False
    search_fields = ["username", "email", "first_name", "last_name", "mobile"]
    filterset_fields = ["role", "status", "branch"]
    ordering_fields = ["first_name", "username", "last_login", "date_joined"]
    ordering = ["first_name"]

    def perform_create(self, serializer):
        from apps.saas.limits import check_limit
        check_limit(self._tenant_kwargs()["business"], "users")
        super().perform_create(serializer)

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            raise ValidationError("You cannot delete your own account.")
        self._audit("delete", instance)
        instance.is_deleted = True
        instance.is_active = False
        instance.save(update_fields=["is_deleted", "is_active"])


class RoleViewSet(make_viewset(Role, "roles", search=("name",), filters=["home_page", "is_admin"], ordering=("name",))):
    serializer_class = RoleSerializer

    def perform_destroy(self, instance):
        if instance.is_system:
            raise ValidationError("System roles cannot be deleted.")
        if instance.users.filter(is_deleted=False).exists():
            raise ValidationError("This role is assigned to users.")
        super().perform_destroy(instance)


@api_view(["GET"])
def permissions_view(request):
    return Response({"modules": MODULES, "labels": MODULE_LABELS, "actions": ACTIONS})


@api_view(["POST"])
def verify_pin(request):
    """POS quick lock screen: the signed-in user re-enters their PIN."""
    pin = str(request.data.get("pin") or "")
    ok = bool(request.user.pin) and check_password(pin, request.user.pin)
    return Response({"valid": ok})
