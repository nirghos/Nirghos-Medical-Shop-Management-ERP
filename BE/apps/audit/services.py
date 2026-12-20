from .models import AuditLog, LoginLog


def client_ip(request):
    fwd = request.META.get("HTTP_X_FORWARDED_FOR")
    return (fwd.split(",")[0].strip() if fwd else request.META.get("REMOTE_ADDR")) or None


def log_action(request, action, instance, summary=None):
    user = request.user if request and request.user.is_authenticated else None
    try:
        AuditLog.objects.create(
            business_id=getattr(instance, "business_id", None) or getattr(user, "business_id", None), user=user, action=action,
            model=instance.__class__.__name__, object_id=str(getattr(instance, "pk", "")), summary=(summary or str(instance))[:250],
            ip_address=client_ip(request) if request else None)
    except Exception:  # auditing must never break the business action
        pass


def log_login(request, username, success, user=None, reason=""):
    try:
        LoginLog.objects.create(user=user, business_id=getattr(user, "business_id", None), username=username[:150], success=success, reason=reason,
                                ip_address=client_ip(request), user_agent=request.META.get("HTTP_USER_AGENT", "")[:255])
    except Exception:
        pass
