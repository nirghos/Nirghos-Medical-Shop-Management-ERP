"""Plan limits are enforced on the server (the UI only mirrors them)."""
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied


def subscription_of(business):
    return getattr(business, "subscription", None)


def check_limit(business, kind):
    from apps.accounts.models import User
    from apps.businesses.models import Branch
    sub = subscription_of(business)
    if sub is None:
        return
    if sub.status in ("expired", "cancelled") or sub.end_date < timezone.localdate() - timezone.timedelta(days=7):
        raise PermissionDenied("Your subscription has expired. Please renew to continue.")
    if kind == "branches" and Branch.objects.filter(business=business).count() >= sub.plan.max_branches:
        raise PermissionDenied(f"Your {sub.plan.name} plan allows {sub.plan.max_branches} branch(es). Upgrade to add more.")
    if kind == "users" and User.objects.filter(business=business, is_deleted=False).count() >= sub.plan.max_users:
        raise PermissionDenied(f"Your {sub.plan.name} plan allows {sub.plan.max_users} staff accounts. Upgrade to add more.")
