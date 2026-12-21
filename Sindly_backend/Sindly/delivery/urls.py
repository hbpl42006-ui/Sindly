from django.urls import path

from .views import (
    RiderAssignmentDetailView,
    RiderAssignmentListView,
    RiderDutyStatusView,
    RiderHistoryView,
    RiderLocationUpdateView,
    RiderLoginView,
    RiderMeView,
)

urlpatterns = [
    path("rider/auth/login/", RiderLoginView.as_view(), name="rider-login"),
    path("rider/me/", RiderMeView.as_view(), name="rider-me"),
    path("rider/status/", RiderDutyStatusView.as_view(), name="rider-status"),
    path("rider/assignments/", RiderAssignmentListView.as_view(), name="rider-assignments"),
    path(
        "rider/assignments/<int:assignment_id>/",
        RiderAssignmentDetailView.as_view(),
        name="rider-assignment-detail",
    ),
    path("rider/location/", RiderLocationUpdateView.as_view(), name="rider-location"),
    path("rider/history/", RiderHistoryView.as_view(), name="rider-history"),
]
