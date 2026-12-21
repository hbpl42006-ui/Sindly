from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    CashfreeWebhookView,
    CashfreeReturnView,
    CheckoutView,
    OrderPaymentStatusView,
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
    path("payments/cashfree/return/", CashfreeReturnView.as_view(), name="cashfree-return"),
    path("payments/cashfree/webhook/", CashfreeWebhookView.as_view(), name="cashfree-webhook"),
    path("orders/<int:order_id>/payment-status/", OrderPaymentStatusView.as_view(), name="order-payment-status"),
    *router.urls,
]
