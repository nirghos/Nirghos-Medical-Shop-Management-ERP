from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.db.models import Q
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.audit.services import log_login
from .serializers import ChangePasswordSerializer, MeSerializer

User = get_user_model()


def _fail(message, code=401):
    return Response({"success": False, "message": message}, status=code)


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        ident = (request.data.get("username") or "").strip()
        password = request.data.get("password") or ""
        if not ident or not password:
            return _fail("Username and password are required.", 400)

        user = User.objects.filter(Q(username__iexact=ident) | Q(email__iexact=ident), is_deleted=False).select_related("business", "branch", "role").first()

        if user and user.locked_until and user.locked_until > timezone.now():
            log_login(request, ident, False, user, "locked")
            return _fail("Account temporarily locked due to too many failed attempts. Try later.", 423)

        if not user or not user.check_password(password):
            if user:
                user.failed_login_attempts += 1
                if user.failed_login_attempts >= settings.MAX_FAILED_LOGINS:
                    user.locked_until = timezone.now() + timedelta(minutes=settings.LOCKOUT_MINUTES)
                    user.failed_login_attempts = 0
                user.save(update_fields=["failed_login_attempts", "locked_until"])
            log_login(request, ident, False, user, "bad credentials")
            return _fail("Invalid username or password.")

        if not user.is_active or user.status != "active":
            log_login(request, ident, False, user, "inactive")
            return _fail("This account is inactive.", 403)
        if user.business_id and user.business.status != "active":
            log_login(request, ident, False, user, "business inactive")
            return _fail("Your business account is inactive.", 403)

        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login = timezone.now()
        user.save(update_fields=["failed_login_attempts", "locked_until", "last_login"])
        log_login(request, ident, True, user)

        refresh = RefreshToken.for_user(user)
        return Response({
            "access": str(refresh.access_token), "refresh": str(refresh),
            "user": MeSerializer(user, context={"request": request}).data,
        })


class LogoutView(APIView):
    def post(self, request):
        try:
            RefreshToken(request.data.get("refresh")).blacklist()
        except Exception:
            pass
        return Response({"success": True, "message": "Logged out."})


class MeView(APIView):
    def get(self, request):
        return Response(MeSerializer(request.user, context={"request": request}).data)

    def patch(self, request):
        ser = MeSerializer(request.user, data=request.data, partial=True, context={"request": request})
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class ChangePasswordView(APIView):
    def post(self, request):
        ser = ChangePasswordSerializer(data=request.data, context={"request": request})
        ser.is_valid(raise_exception=True)
        if not request.user.check_password(ser.validated_data["old_password"]):
            return _fail("Old password is incorrect.", 400)
        request.user.set_password(ser.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response({"success": True, "message": "Password changed."})


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        email = (request.data.get("email") or "").strip()
        user = User.objects.filter(email__iexact=email, is_active=True, is_deleted=False).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
            send_mail("Reset your Nirghos Medical ERP password", f"Reset link: {link}", None, [user.email], fail_silently=True)
        return Response({"success": True, "message": "If the email exists, a reset link has been sent."})


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(request.data.get("uid", ""))))
        except Exception:
            user = None
        if not user or not default_token_generator.check_token(user, request.data.get("token", "")):
            return _fail("Invalid or expired link.", 400)
        new_password = request.data.get("new_password", "")
        try:
            validate_password(new_password, user)
        except ValidationError as e:
            return _fail(" ".join(e.messages), 400)
        user.set_password(new_password)
        user.save(update_fields=["password"])
        return Response({"success": True, "message": "Password has been reset."})
