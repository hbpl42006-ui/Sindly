from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    MerchantCategoriesView,
    MerchantDashboardView,
    MerchantInventoryUpdateView,
    MerchantLoginView,
    MerchantMeView,
    MerchantOrderStatusUpdateView,
    MerchantOrderViewSet,
    MerchantProductViewSet,
)

router = DefaultRouter()
router.register("merchant/orders", MerchantOrderViewSet, basename="merchant-order")
router.register("merchant/products", MerchantProductViewSet, basename="merchant-product")

urlpatterns = [
    path("merchant/auth/login/", MerchantLoginView.as_view(), name="merchant-login"),
    path("merchant/auth/me/", MerchantMeView.as_view(), name="merchant-me"),
    path("merchant/dashboard/", MerchantDashboardView.as_view(), name="merchant-dashboard"),
    path("merchant/categories/", MerchantCategoriesView.as_view(), name="merchant-categories"),
    path(
        "merchant/orders/<int:order_id>/status/",
        MerchantOrderStatusUpdateView.as_view(),
        name="merchant-order-status",
    ),
    path(
        "merchant/inventory/<int:variant_id>/",
        MerchantInventoryUpdateView.as_view(),
        name="merchant-inventory-update",
    ),
    *router.urls,
]
