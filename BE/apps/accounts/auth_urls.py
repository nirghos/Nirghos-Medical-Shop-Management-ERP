from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import auth_views as v

urlpatterns = [
    path("login/", v.LoginView.as_view(), name="login"),
    path("refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("logout/", v.LogoutView.as_view(), name="logout"),
    path("me/", v.MeView.as_view(), name="me"),
    path("change-password/", v.ChangePasswordView.as_view(), name="change-password"),
    path("forgot-password/", v.ForgotPasswordView.as_view(), name="forgot-password"),
    path("reset-password/", v.ResetPasswordView.as_view(), name="reset-password"),
]
