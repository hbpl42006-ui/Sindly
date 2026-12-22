from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    CustomerAddressViewSet,
    MeView,
    OTPRequestView,
    OTPVerifyView,
    PushRegisterView,
    ServiceZoneCheckView,
)

router = DefaultRouter()
router.register("addresses", CustomerAddressViewSet, basename="address")

urlpatterns = [
    path("auth/otp/request/", OTPRequestView.as_view(), name="auth-otp-request"),
    path("auth/otp/verify/", OTPVerifyView.as_view(), name="auth-otp-verify"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    path("push/register/", PushRegisterView.as_view(), name="push-register"),
    path("service-zones/check/", ServiceZoneCheckView.as_view(), name="service-zone-check"),
    *router.urls,
]
