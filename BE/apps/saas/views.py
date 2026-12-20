from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Sum
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import api_view
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from apps.accounts.models import Role
from apps.businesses.models import Branch, Business
from apps.businesses.services import setup_business
from .models import Plan, Subscription

User = get_user_model()


class IsSuperAdmin(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_superuser)


class PlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = Plan
        exclude = ["is_deleted"]


class PlanViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    queryset = Plan.objects.all()
    serializer_class = PlanSerializer


class TenantSerializer(serializers.ModelSerializer):
    plan = serializers.CharField(source="subscription.plan.name", read_only=True, default="")
    subscription_status = serializers.CharField(source="subscription.status", read_only=True, default="")
    end_date = serializers.DateField(source="subscription.end_date", read_only=True, default=None)
    branches = serializers.SerializerMethodField()
    users = serializers.SerializerMethodField()

    class Meta:
        model = Business
        fields = ["id", "name", "legal_name", "email", "phone", "city", "gstin", "status", "created_at", "plan", "subscription_status", "end_date", "branches", "users"]

    def get_branches(self, o):
        return Branch.objects.filter(business=o).count()

    def get_users(self, o):
        return User.objects.filter(business=o, is_deleted=False).count()


class TenantViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    queryset = Business.objects.select_related("subscription__plan")
    serializer_class = TenantSerializer
    search_fields = ["name", "email", "phone", "city"]
    filterset_fields = ["status"]
    http_method_names = ["get", "post", "patch", "head", "options"]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        """Onboard a pharmacy: business + default branch + roles + owner user + trial subscription."""
        d = request.data
        for f in ("name", "owner_email", "owner_password", "plan"):
            if not d.get(f):
                raise serializers.ValidationError({f: "Required."})
        if User.objects.filter(email__iexact=d["owner_email"]).exists():
            raise serializers.ValidationError({"owner_email": "Already registered."})
        plan = Plan.objects.get(pk=d["plan"])
        b = Business.objects.create(name=d["name"], email=d["owner_email"], phone=d.get("phone", ""), city=d.get("city", ""))
        setup_business(b)
        Branch.objects.create(business=b, name="Main Branch", code="MAIN", is_default=True, city=d.get("city", ""))
        owner_role = Role.objects.get(business=b, name="Owner")
        user = User(username=d["owner_email"], email=d["owner_email"], first_name=d.get("owner_name", ""), business=b, role=owner_role)
        user.set_password(d["owner_password"])
        user.save()
        today = timezone.localdate()
        Subscription.objects.create(business=b, plan=plan, status="trial", start_date=today, end_date=today + timedelta(days=14))
        return Response(TenantSerializer(b).data, status=201)


@api_view(["GET"])
def saas_dashboard(request):
    if not request.user.is_superuser:
        from rest_framework.exceptions import PermissionDenied
        raise PermissionDenied()
    subs = Subscription.objects.select_related("plan")
    active = subs.filter(status__in=["active", "grace"])
    mrr = sum((s.plan.monthly_price if s.billing_cycle == "monthly" else s.plan.yearly_price / 12 for s in active), 0)
    return Response({
        "tenants": Business.objects.count(), "active": active.count(), "trial": subs.filter(status="trial").count(), "expired": subs.filter(status="expired").count(),
        "mrr": round(float(mrr), 2), "arr": round(float(mrr) * 12, 2),
        "by_plan": list(subs.values("plan__name").annotate(n=Count("id")).order_by("-n"))})
