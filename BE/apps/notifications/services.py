from datetime import timedelta

from django.utils import timezone

from .models import Notification


def notify(business, title, message="", *, user=None, branch=None, module="", kind="info", link="", dedupe_hours=0):
    """Create an in-app notification. dedupe_hours > 0 skips an identical unread one created recently (e.g. low stock)."""
    try:
        if dedupe_hours:
            since = timezone.now() - timedelta(hours=dedupe_hours)
            if Notification.objects.filter(business=business, title=title, branch=branch, user=user, created_at__gte=since).exists():
                return None
        return Notification.objects.create(business=business, user=user, branch=branch, module=module, kind=kind, title=title[:150],
                                           message=message[:500], link=link[:200])
    except Exception:
        return None
