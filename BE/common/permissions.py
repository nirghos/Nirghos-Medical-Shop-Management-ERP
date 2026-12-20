from rest_framework.permissions import BasePermission

ACTION_MAP = {
    "list": "view", "retrieve": "view", "create": "create",
    "update": "edit", "partial_update": "edit", "destroy": "delete",
    "export": "export", "bulk_delete": "delete",
}


def user_has_permission(user, module, action):
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    role = getattr(user, "role", None)
    if role is None or role.is_deleted:
        return False
    if role.is_admin:
        return True
    return action in (role.permissions or {}).get(module, [])


def is_business_admin(user):
    return bool(user and user.is_authenticated and (user.is_superuser or (user.role_id and user.role.is_admin)))


class ModulePermission(BasePermission):
    """Views set `permission_module` and optionally `action_permissions` ({action_name: "view"|"edit"|...}) for custom actions.
    A view may also set `extra_modules` = other modules that also grant read access (e.g. POS needs the menu)."""

    def has_permission(self, request, view):
        module = getattr(view, "permission_module", None)
        if module is None:
            return bool(request.user and request.user.is_authenticated)
        view_action = getattr(view, "action", None)
        custom = getattr(view, "action_permissions", {})
        action = custom.get(view_action) or ACTION_MAP.get(view_action)
        if action is None:  # safe fallback by HTTP method
            action = "view" if request.method in ("GET", "HEAD", "OPTIONS") else "edit"
        allowed = user_has_permission(request.user, module, action)
        if not allowed and action == "view":
            allowed = any(user_has_permission(request.user, m, "view") for m in getattr(view, "extra_modules", ()))
        if not allowed:
            return False
        business = getattr(request.user, "business", None)
        if business is not None and not request.user.is_superuser and business.status != "active":
            self.message = "This business account is inactive."
            return False
        return True
