from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminCategoryViewSet,
    AdminDashboardView,
    AdminLoginView,
    AdminMerchantDetailView,
    AdminMerchantListView,
    AdminMerchantOnboardView,
    AdminMerchantStaffCreateView,
    AdminMerchantStaffResetPasswordView,
    AdminMerchantStatusView,
    AdminOrderCancelView,
    AdminOrderDetailView,
    AdminOrderListView,
    AdminRiderListView,
    AdminRiderVerifyView,
    AdminZoneListView,
)

router = DefaultRouter()
router.register("admin/categories", AdminCategoryViewSet, basename="admin-category")

urlpatterns = [
    path("admin/login/", AdminLoginView.as_view(), name="admin-login"),
    path("admin/dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("admin/merchants/", AdminMerchantListView.as_view(), name="admin-merchants"),
    path("admin/merchants/create/", AdminMerchantOnboardView.as_view(), name="admin-merchant-onboard"),
    path(
        "admin/merchants/<int:merchant_id>/",
        AdminMerchantDetailView.as_view(),
        name="admin-merchant-detail",
    ),
    path(
        "admin/merchants/<int:merchant_id>/status/",
        AdminMerchantStatusView.as_view(),
        name="admin-merchant-status",
    ),
    path(
        "admin/merchants/<int:merchant_id>/staff/",
        AdminMerchantStaffCreateView.as_view(),
        name="admin-merchant-staff-create",
    ),
    path(
        "admin/merchants/<int:merchant_id>/staff/<int:staff_id>/reset-password/",
        AdminMerchantStaffResetPasswordView.as_view(),
        name="admin-merchant-staff-reset",
    ),
    path("admin/riders/", AdminRiderListView.as_view(), name="admin-riders"),
    path(
        "admin/riders/<int:rider_id>/verify/",
        AdminRiderVerifyView.as_view(),
        name="admin-rider-verify",
    ),
    path("admin/orders/", AdminOrderListView.as_view(), name="admin-orders"),
    path(
        "admin/orders/<int:order_id>/",
        AdminOrderDetailView.as_view(),
        name="admin-order-detail",
    ),
    path(
        "admin/orders/<int:order_id>/cancel/",
        AdminOrderCancelView.as_view(),
        name="admin-order-cancel",
    ),
    path("admin/zones/", AdminZoneListView.as_view(), name="admin-zones"),
    *router.urls,
]
