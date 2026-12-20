from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from common.constants import ACTIONS, MODULES
from common.crud import ScopedSerializer, make_serializer
from .models import Role

User = get_user_model()


class RoleSerializer(make_serializer(Role, read_only=("is_system",))):
    user_count = serializers.SerializerMethodField()

    def get_user_count(self, obj):
        return obj.users.filter(is_deleted=False).count()

    def validate_permissions(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Invalid permissions.")
        for module, acts in value.items():
            if module not in MODULES or not isinstance(acts, list) or any(a not in ACTIONS for a in acts):
                raise serializers.ValidationError(f"Invalid permission entry for '{module}'.")
        return value


class UserSerializer(ScopedSerializer):
    password = serializers.CharField(write_only=True, required=False, allow_blank=True, min_length=8)
    pos_pin = serializers.CharField(write_only=True, required=False, allow_blank=True, min_length=4, max_length=6)
    role_name = serializers.CharField(source="role.name", read_only=True, default=None)
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "full_name", "mobile", "role", "role_name", "branch", "branch_name", "status",
                  "is_active", "password", "pos_pin", "last_login", "date_joined", "business"]
        read_only_fields = ["business", "last_login", "date_joined"]

    def validate_password(self, value):
        if value:  # blank on edit = keep the current password
            validate_password(value)
        return value

    def validate_pos_pin(self, value):
        if value and not value.isdigit():
            raise serializers.ValidationError("PIN must be 4-6 digits.")
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": "Password is required."})
        return super().validate(attrs)

    def create(self, validated):
        password = validated.pop("password")
        pin = validated.pop("pos_pin", "")
        user = User(**validated)  # noqa
        user.set_password(password)
        if pin:
            user.pin = make_password(pin)
        user.save()
        return user

    def update(self, instance, validated):
        password = validated.pop("password", None)
        pin = validated.pop("pos_pin", None)
        for k, v in validated.items():
            setattr(instance, k, v)
        if password:
            instance.set_password(password)
        if pin:
            instance.pin = make_password(pin)
        instance.save()
        return instance

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data.pop("role_label", None)
        data.pop("branch_label", None)
        return data


class MeSerializer(serializers.ModelSerializer):
    business_name = serializers.CharField(source="business.name", read_only=True, default=None)
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    role_name = serializers.CharField(source="role.name", read_only=True, default=None)
    home_page = serializers.CharField(read_only=True)
    is_admin = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()
    branches = serializers.SerializerMethodField()
    business_settings = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "mobile", "business", "business_name", "branch", "branch_name", "role",
                  "role_name", "home_page", "is_superuser", "is_admin", "permissions", "branches", "business_settings", "profile_photo"]
        read_only_fields = ["id", "username", "business", "branch", "role", "is_superuser", "profile_photo"]

    def get_is_admin(self, obj):
        return bool(obj.is_superuser or (obj.role_id and obj.role.is_admin))

    def get_permissions(self, obj):
        return (obj.role.permissions or {}) if obj.role_id else {}

    def get_branches(self, obj):
        from apps.businesses.models import Branch
        if not obj.business_id and not obj.is_superuser:
            return []
        qs = Branch.objects.filter(status="active")
        qs = qs.filter(business_id=obj.business_id) if obj.business_id else qs
        if obj.branch_id and not self.get_is_admin(obj):
            qs = qs.filter(pk=obj.branch_id)
        return [{"id": str(b.pk), "name": b.name, "code": b.code, "is_default": b.is_default} for b in qs]

    def get_business_settings(self, obj):
        b = obj.business
        if b is None:
            return None
        return {"currency_symbol": b.currency_symbol, "gst_scheme": b.gst_scheme, "prices_include_tax": b.prices_include_tax, "modules": b.modules or [],
                "logo": b.logo.url if b.logo else None, "tagline": b.tagline}


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField()
    new_password = serializers.CharField(min_length=8)

    def validate_new_password(self, value):
        validate_password(value, self.context["request"].user)
        return value
