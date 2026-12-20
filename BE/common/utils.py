from datetime import date, datetime

from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError


def get_business(request):
    """The caller's business (super admin: ?business=<id>)."""
    from apps.businesses.models import Business
    user = request.user
    if user.is_superuser:
        bid = request.query_params.get("business") or (request.data.get("business") if hasattr(request, "data") and hasattr(request.data, "get") else None)
        if not bid:
            first = Business.objects.order_by("created_at").first()
            if first:
                return first
            raise PermissionDenied("Super admin: pass ?business=<id>.")
        try:
            return Business.objects.get(pk=bid)
        except Exception:
            raise ValidationError({"business": "Unknown business."})
    if not user.business_id:
        raise PermissionDenied("User is not linked to a business.")
    return user.business


def branch_locked(user):
    """Users tied to one branch (cashier, waiter, branch manager ...) only ever see that branch."""
    from common.permissions import is_business_admin
    return bool(getattr(user, "branch_id", None)) and not is_business_admin(user)


def requested_branch_id(request):
    """Branch filter for list endpoints: locked users -> their branch; others -> X-Branch-Id header / ?branch= (or None = all)."""
    user = request.user
    if branch_locked(user):
        return str(user.branch_id)
    val = request.headers.get("X-Branch-Id") or request.query_params.get("branch")
    return val if val and val != "all" else None


def get_branch(request, required=True):
    """The branch a new operational record is created in."""
    from apps.businesses.models import Branch
    business = get_business(request)
    user = request.user
    if branch_locked(user):
        return user.branch
    bid = None
    if hasattr(request, "data") and hasattr(request.data, "get"):
        bid = request.data.get("branch")
    bid = bid or request.headers.get("X-Branch-Id") or request.query_params.get("branch")
    qs = Branch.objects.filter(business=business)
    if bid and bid != "all":
        b = qs.filter(pk=bid).first()
        if not b:
            raise ValidationError({"branch": "Unknown branch."})
        return b
    b = qs.filter(is_default=True).first() or qs.filter(status="active").order_by("created_at").first()
    if not b and required:
        raise ValidationError({"branch": "Create a branch first (Branches -> Add branch)."})
    return b


def parse_date(value, field="date"):
    if not value:
        return None
    if isinstance(value, date):
        return value
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except ValueError:
        raise ValidationError({field: "Use YYYY-MM-DD."})


def today():
    return timezone.localdate()


def next_number(model, business, field, prefix, width=5, extra=None):
    """Sequential human number per business, e.g. PO-00012 (gap-free enough for a cafe; unique by DB constraint)."""
    qs = model.all_objects.filter(business=business, **(extra or {})) if hasattr(model, "all_objects") else model.objects.filter(business=business)
    count = qs.count() + 1
    while True:
        candidate = f"{prefix}{str(count).zfill(width)}"
        if not qs.filter(**{field: candidate}).exists():
            return candidate
        count += 1


def month_starts(n):
    """First day of the last n months (oldest first, current month last)."""
    from datetime import timedelta
    s = today().replace(day=1)
    out = [s]
    for _ in range(n - 1):
        s = (s - timedelta(days=1)).replace(day=1)
        out.append(s)
    return list(reversed(out))
