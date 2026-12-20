from django.db.models import Q
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from common.permissions import user_has_permission
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    read = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = ["id", "kind", "module", "title", "message", "link", "read", "created_at"]

    def get_read(self, obj):
        uid = str(self.context["request"].user.pk)
        return obj.is_read if obj.user_id else uid in (obj.read_by or [])


class MyNotificationViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """The signed-in user's notifications: their own + broadcasts for modules they can see (and their branch)."""
    serializer_class = NotificationSerializer
    filterset_fields = ["kind"]

    def get_queryset(self):
        u = self.request.user
        if not u.business_id:
            return Notification.objects.none()
        mods = [""] + [m for m in ("inventory", "batches", "purchases", "prescriptions", "sales", "suppliers", "customers", "transfers", "accounting", "hr")
                       if user_has_permission(u, m, "view")]
        qs = Notification.objects.filter(business_id=u.business_id).filter(Q(user=u) | Q(user__isnull=True, module__in=mods))
        if u.branch_id:
            qs = qs.filter(Q(branch__isnull=True) | Q(branch_id=u.branch_id))
        return qs.order_by("-created_at")

    def list(self, request, *args, **kwargs):
        qs = self.get_queryset()[:60]
        data = self.get_serializer(qs, many=True).data
        return Response({"results": data, "unread": sum(1 for d in data if not d["read"])})

    @action(detail=False, methods=["post"], url_path="mark-read")
    def mark_read(self, request):
        uid = str(request.user.pk)
        ids = request.data.get("ids")
        qs = self.get_queryset()
        if ids:
            qs = qs.filter(pk__in=ids)
        for n in qs[:200]:
            if n.user_id:
                if not n.is_read:
                    n.is_read = True
                    n.save(update_fields=["is_read"])
            elif uid not in (n.read_by or []):
                n.read_by = [*(n.read_by or []), uid]
                n.save(update_fields=["read_by"])
        return Response({"success": True})
