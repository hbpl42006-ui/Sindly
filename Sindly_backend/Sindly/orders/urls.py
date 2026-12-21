from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    CheckoutView,
    OnlinePaymentCreateOrderStubView,
    OnlinePaymentWebhookStubView,
    OrderViewSet,
)

router = DefaultRouter()
router.register("orders", OrderViewSet, basename="order")

urlpatterns = [
    path("checkout/", CheckoutView.as_view(), name="checkout"),
    path(
        "payments/online/create-order/",
        OnlinePaymentCreateOrderStubView.as_view(),
        name="payment-online-create-order",
    ),
    path(
        "payments/online/webhook/",
        OnlinePaymentWebhookStubView.as_view(),
        name="payment-online-webhook",
    ),
    *router.urls,
]
