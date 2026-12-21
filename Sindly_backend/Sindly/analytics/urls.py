from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin/coupons", views.AdminCouponViewSet, basename="admin-coupon")
router.register("merchant/coupons", views.MerchantCouponViewSet, basename="merchant-coupon")
router.register(
    "admin/announcements", views.AdminAnnouncementViewSet, basename="admin-announcement"
)

urlpatterns = [
    # merchant analytics
    path("merchant/analytics/sales-trend/", views.MerchantSalesTrendView.as_view()),
    path("merchant/analytics/top-products/", views.MerchantTopProductsView.as_view()),
    path("merchant/analytics/customer-insights/", views.MerchantCustomerInsightsView.as_view()),
    path("merchant/analytics/peak-hours/", views.MerchantPeakHoursView.as_view()),
    # admin analytics
    path("admin/analytics/platform-trend/", views.AdminPlatformTrendView.as_view()),
    path("admin/analytics/merchant-leaderboard/", views.AdminMerchantLeaderboardView.as_view()),
    path("admin/analytics/rider-performance/", views.AdminRiderPerformanceView.as_view()),
    path("admin/analytics/retention/", views.AdminRetentionView.as_view()),
    # customer
    path("coupons/validate/", views.CouponValidateView.as_view(), name="coupon-validate"),
    path("referrals/my-code/", views.ReferralMyCodeView.as_view(), name="referral-my-code"),
    path("referrals/apply/", views.ReferralApplyView.as_view(), name="referral-apply"),
    path("announcements/active/", views.ActiveAnnouncementsView.as_view(), name="announcements-active"),
    *router.urls,
]
