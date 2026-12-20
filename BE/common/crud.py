"""Generic, tenant-safe CRUD building blocks.

Every module declares its models and calls `make_viewset(...)`; custom business actions are added by subclassing the result.
What each list endpoint gets for free: business isolation, branch scoping (X-Branch-Id header / user's own branch), module
permissions, search / filter / ordering / pagination, `?export=xlsx|csv|pdf`, bulk delete, soft delete, audit log, a `<field>_label`
next to every foreign key (so the UI never needs extra requests), and nested `items` writing for documents (PO, GRN, recipes ...).
"""
from django.db import models, transaction
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from .export import export_response, tabulate_rows
from .permissions import ModulePermission, user_has_permission
from .utils import get_branch, get_business, requested_branch_id

TENANT_FIELDS = ("business",)


def _has_field(model, name):
    return any(f.name == name for f in model._meta.get_fields())


class ScopedSerializer(serializers.ModelSerializer):
    """Rejects related objects of another business, turns (business, x) unique clashes into 400s, adds FK labels."""

    def get_fields(self):
        fields = super().get_fields()
        if "branch" in fields and not fields["branch"].read_only:
            fields["branch"].required = False  # the server picks the working branch (X-Branch-Id header / user's branch)
        return fields

    def _business_id(self):
        request = self.context.get("request")
        if not request:
            return None
        user = request.user
        if user.is_superuser:
            return getattr(self.instance, "business_id", None) or (get_business(request).pk if request else None)
        return user.business_id

    def validate(self, attrs):
        attrs = super().validate(attrs)
        business_id = self._business_id()
        if not business_id:
            return attrs
        self._check_unique_together(attrs, business_id)
        for name, value in attrs.items():
            if value is None or name == "business":
                continue
            if hasattr(value, "business_id") and str(value.business_id) != str(business_id):
                raise serializers.ValidationError({name: "Selected record belongs to a different business."})
        return attrs

    def _check_unique_together(self, attrs, business_id):
        model = getattr(self.Meta, "model", None)
        manager = getattr(model, "all_objects", model._default_manager)
        for group in model._meta.unique_together:
            if "business" not in group:
                continue
            fields = [f for f in group if f != "business"]
            if not all(f in attrs or self.instance is not None for f in fields):
                continue
            values = {f: (attrs[f] if f in attrs else getattr(self.instance, f, None)) for f in fields}
            if any(v is None or v == "" for v in values.values()):
                continue
            lookup = {"business_id": business_id}
            for f, v in values.items():
                lookup[f + "__iexact" if isinstance(v, str) else f] = v
            qs = manager.filter(**lookup)
            if self.instance is not None:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError({fields[-1]: "This value already exists (it may belong to a deleted record)."})

    def to_representation(self, instance):
        data = super().to_representation(instance)
        for f in instance._meta.concrete_fields:
            if f.is_relation and f.many_to_one and f.name != "business" and f.name in data:
                obj = getattr(instance, f.name, None)
                data[f.name + "_label"] = str(obj) if obj is not None else None
        return data


def make_serializer(model, read_only=(), exclude=(), name=None, base=ScopedSerializer):
    meta = type("Meta", (), {"model": model, "exclude": ("is_deleted", *exclude) if hasattr(model, "is_deleted") else tuple(exclude),
                             "read_only_fields": ("business", "created_at", "updated_at", *read_only)})
    return type(name or f"{model.__name__}Serializer", (base,), {"Meta": meta})


class ItemSerializer(serializers.ModelSerializer):
    """Line item of a document; adds FK labels."""

    def to_representation(self, instance):
        data = super().to_representation(instance)
        for f in instance._meta.concrete_fields:
            if f.is_relation and f.many_to_one and f.name in data:
                obj = getattr(instance, f.name, None)
                data[f.name + "_label"] = str(obj) if obj is not None else None
        return data


def make_item_serializer(item_model, parent_fk, read_only=()):
    """Line items are plain models (UUID pk, no soft delete); the parent FK is set by the document serializer."""
    meta = type("Meta", (), {"model": item_model, "exclude": (parent_fk,), "read_only_fields": ("id", *read_only)})
    return type(f"{item_model.__name__}Serializer", (ItemSerializer,), {"Meta": meta})


class NestedItemsMixin:
    """Serializer mixin: writes `items` (list of dicts) into `item_model` rows linked by `parent_fk`; replaces the whole list on update."""
    item_model = None
    parent_fk = None

    def _save_items(self, parent, items):
        if items is None:
            return
        self.item_model.objects.filter(**{self.parent_fk: parent}).delete()
        for row in items:
            row = dict(row)
            row.pop("id", None)
            business_id = getattr(parent, "business_id", None)
            for k, v in row.items():
                if hasattr(v, "business_id") and business_id and str(v.business_id) != str(business_id):
                    raise serializers.ValidationError({"items": f"{k}: belongs to a different business."})
            self.item_model.objects.create(**{self.parent_fk: parent}, **row)

    def validate_items(self, value):
        if self.Meta.model and getattr(self, "require_items", True) and not value:
            raise serializers.ValidationError("Add at least one line item.")
        return value

    @transaction.atomic
    def create(self, validated):
        items = validated.pop("items", [])
        obj = super().create(validated)
        self._save_items(obj, items)
        self.after_items(obj)
        return obj

    @transaction.atomic
    def update(self, instance, validated):
        items = validated.pop("items", None)
        obj = super().update(instance, validated)
        self._save_items(obj, items)
        self.after_items(obj)
        return obj

    def after_items(self, obj):
        """Recalculate totals etc."""


def make_document_serializer(model, item_model, parent_fk, read_only=(), item_read_only=(), exclude=(), base=ScopedSerializer):
    item_ser = make_item_serializer(item_model, parent_fk, read_only=item_read_only)
    meta = type("Meta", (), {"model": model, "exclude": ("is_deleted", *exclude),
                             "read_only_fields": ("business", "created_at", "updated_at", *read_only)})
    return type(f"{model.__name__}Serializer", (NestedItemsMixin, base), {
        "Meta": meta, "item_model": item_model, "parent_fk": parent_fk, "items": item_ser(many=True, required=False),
    })


class TenantScopedMixin:
    permission_classes = [ModulePermission]
    branch_scoped = None  # None = auto (model has a `branch` field)

    def _is_branch_scoped(self):
        if self.branch_scoped is not None:
            return self.branch_scoped
        return _has_field(self.queryset.model, "branch")

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if user.is_superuser:
            business = self.request.query_params.get("business")
            qs = qs.filter(business_id=business) if business else qs
        elif not user.business_id:
            return qs.none()
        else:
            qs = qs.filter(business_id=user.business_id)
        if self._is_branch_scoped():
            bid = requested_branch_id(self.request)
            if bid:
                qs = qs.filter(branch_id=bid)
        return qs

    def _tenant_kwargs(self, serializer=None):
        user = self.request.user
        extra = {"business": get_business(self.request)} if user.is_superuser else {"business": user.business}
        if not user.is_superuser and not user.business_id:
            raise PermissionDenied("User is not linked to a business.")
        if self._is_branch_scoped():
            given = serializer.validated_data.get("branch") if serializer is not None else None
            from .utils import branch_locked
            if given is None or branch_locked(user):
                extra["branch"] = get_branch(self.request)
        return extra

    def _audit(self, action_name, instance, summary=None):
        from apps.audit.services import log_action
        log_action(self.request, action_name, instance, summary)

    def perform_create(self, serializer):
        obj = serializer.save(**self._tenant_kwargs(serializer))
        self._audit("create", obj)

    def perform_update(self, serializer):
        obj = serializer.save()
        self._audit("update", obj)

    def perform_destroy(self, instance):
        self._audit("delete", instance)
        instance.delete()


class ExportMixin:
    export_title = None

    def list(self, request, *args, **kwargs):
        fmt = request.query_params.get("export")
        if fmt in ("xlsx", "csv", "pdf"):
            if not user_has_permission(request.user, self.permission_module, "export"):
                raise PermissionDenied("You do not have permission to export.")
            qs = self.filter_queryset(self.get_queryset())[:5000]
            rows = self.get_serializer(qs, many=True).data
            headers, matrix = tabulate_rows(rows)
            title = self.export_title or self.queryset.model._meta.verbose_name_plural.title()
            return export_response(title, headers, matrix, fmt)
        return super().list(request, *args, **kwargs)

    @action(detail=False, methods=["post"], url_path="bulk-delete")
    def bulk_delete(self, request):
        ids = request.data.get("ids") or []
        if not isinstance(ids, list) or not ids:
            raise ValidationError({"ids": "Select at least one record."})
        done = 0
        for obj in self.get_queryset().filter(pk__in=ids[:200]):
            try:
                self.perform_destroy(obj)
                done += 1
            except ValidationError:
                continue
        return Response({"success": True, "deleted": done})


def auto_filters(model):
    filters = {}
    for f in model._meta.concrete_fields:
        if f.name in ("business", "id", "is_deleted"):
            continue
        if isinstance(f, models.DateField) and not isinstance(f, models.DateTimeField):
            filters[f.name] = ["exact", "gte", "lte"]
        elif (f.is_relation and f.many_to_one) or f.choices or isinstance(f, models.BooleanField):
            filters[f.name] = ["exact"]
    return filters


def make_viewset(model, module, *, search=(), filters=None, ordering=("-created_at",), read_only=(), exclude=(), serializer=None,
                 select=(), prefetch=(), name=None, base=(), extra_modules=(), branch_scoped=None):
    fk_names = [f.name for f in model._meta.concrete_fields if f.is_relation and f.many_to_one and f.name != "business"]
    attrs = dict(
        queryset=model.objects.all().select_related(*fk_names, *select).prefetch_related(*prefetch),
        serializer_class=serializer or make_serializer(model, read_only, exclude),
        permission_module=module, search_fields=list(search), filterset_fields=auto_filters(model) if filters is None else filters,
        ordering_fields="__all__", ordering=list(ordering), extra_modules=tuple(extra_modules), branch_scoped=branch_scoped,
    )
    bases = (*base, TenantScopedMixin, ExportMixin, viewsets.ModelViewSet)
    return type(name or f"{model.__name__}ViewSet", bases, attrs)
