from rest_framework import serializers, viewsets

from common.crud import ExportMixin
from common.permissions import ModulePermission
from .models import AuditLog, LoginLog


class AuditSerializer(serializers.ModelSerializer):
    user_name = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = ["id", "user", "user_name", "action", "model", "object_id", "summary", "ip_address", "created_at"]

    def get_user_name(self, obj):
        return str(obj.user) if obj.user else "System"


class LoginSerializer(serializers.ModelSerializer):
    class Meta:
        model = LoginLog
        fields = ["id", "username", "success", "reason", "ip_address", "user_agent", "created_at"]


class _Base(ExportMixin, viewsets.ReadOnlyModelViewSet):
    permission_classes = [ModulePermission]
    permission_module = "audit"
    ordering_fields = ["created_at"]
    ordering = ["-created_at"]

    def get_queryset(self):
        qs = super().get_queryset()
        u = self.request.user
        if u.is_superuser:
            return qs
        return qs.filter(business_id=u.business_id) if u.business_id else qs.none()


class AuditLogViewSet(_Base):
    queryset = AuditLog.objects.select_related("user")
    serializer_class = AuditSerializer
    search_fields = ["summary", "model", "user__username", "user__first_name"]
    filterset_fields = ["action", "model", "user"]


class LoginLogViewSet(_Base):
    queryset = LoginLog.objects.all()
    serializer_class = LoginSerializer
    search_fields = ["username", "ip_address"]
    filterset_fields = ["success"]
