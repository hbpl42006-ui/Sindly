from accounts.models import EmailOTP, PhoneOTP
from django.contrib.auth.hashers import check_password
from django.db import transaction
from django.utils import timezone
from orders.models import Order, OrderStatusHistory
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import DeliveryAssignment, Rider, RiderLocationEvent
from .permissions import IsApprovedRider
from .serializers import (
    DeliveryAssignmentSerializer,
    DeliveryAssignmentUpdateSerializer,
    RiderDutyStatusSerializer,
    RiderLocationSerializer,
    RiderLoginSerializer,
    RiderProfileSerializer,
)
from .services import auto_assign_rider
from .throttles import RiderLocationThrottle

ACTIVE_ASSIGNMENT_STATUSES = (
    DeliveryAssignment.Status.ASSIGNED,
    DeliveryAssignment.Status.ACCEPTED,
    DeliveryAssignment.Status.PICKED_UP,
)

ALLOWED_ASSIGNMENT_TRANSITIONS = {
    DeliveryAssignment.Status.ASSIGNED: [
        DeliveryAssignment.Status.ACCEPTED,
        DeliveryAssignment.Status.REJECTED,
    ],
    DeliveryAssignment.Status.ACCEPTED: [DeliveryAssignment.Status.PICKED_UP],
    DeliveryAssignment.Status.PICKED_UP: [DeliveryAssignment.Status.DELIVERED],
    DeliveryAssignment.Status.DELIVERED: [],
    DeliveryAssignment.Status.REJECTED: [],
    DeliveryAssignment.Status.REASSIGNED: [],
}


class RiderLoginView(APIView):
    """
    POST /api/v1/rider/auth/login/

    Reuses the phone OTP created by POST /api/v1/auth/otp/request/
    and issues JWT tokens only for approved Rider accounts.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RiderLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data.get("email")
        phone_number = serializer.validated_data.get("phone_number")
        otp_code = serializer.validated_data["otp"]

        if email:
            record = (
                EmailOTP.objects.filter(email=email, consumed_at__isnull=True)
                .order_by("-created_at")
                .first()
            )
        else:
            record = (
                PhoneOTP.objects.filter(phone_number=phone_number, consumed_at__isnull=True)
                .order_by("-created_at")
                .first()
            )
        if record is None:
            return Response(
                {
                    "code": "OTP_NOT_FOUND",
                    "message": "No active OTP found. Please request a new OTP.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        if record.is_expired:
            return Response(
                {"code": "OTP_EXPIRED", "message": "This OTP has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if record.attempts >= record.max_attempts:
            return Response(
                {
                    "code": "OTP_MAX_ATTEMPTS",
                    "message": "Too many incorrect attempts. Request a new OTP.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not check_password(otp_code, record.code_hash):
            record.attempts += 1
            record.save(update_fields=["attempts", "updated_at"])
            return Response(
                {"code": "OTP_INVALID", "message": "Incorrect OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        riders = Rider.objects.select_related("user", "zone")
        rider = (
            riders.filter(user__email__iexact=email).first()
            if email
            else riders.filter(phone_number=phone_number).first()
        )
        if rider is None:
            return Response(
                {
                    "code": "RIDER_NOT_FOUND",
                    "message": "No delivery partner account found for this email." if email else "No delivery partner account found for this phone number.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        if not rider.is_approved:
            return Response(
                {
                    "code": "RIDER_NOT_APPROVED",
                    "message": f"Your rider account is currently {rider.verification_status}.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        record.consumed_at = timezone.now()
        record.save(update_fields=["consumed_at", "updated_at"])

        refresh = RefreshToken.for_user(rider.user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "rider": RiderProfileSerializer(rider).data,
            },
            status=status.HTTP_200_OK,
        )


class RiderMeView(APIView):
    """GET /api/v1/rider/me/"""

    permission_classes = [IsApprovedRider]

    def get(self, request):
        return Response(RiderProfileSerializer(request.user.rider_profile).data)


class RiderDutyStatusView(APIView):
    """PATCH /api/v1/rider/status/ — toggle online/offline duty status."""

    permission_classes = [IsApprovedRider]

    def patch(self, request):
        serializer = RiderDutyStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rider = request.user.rider_profile
        rider.is_online = serializer.validated_data["is_online"]
        rider.save(update_fields=["is_online", "updated_at"])
        return Response(RiderProfileSerializer(rider).data, status=status.HTTP_200_OK)


class RiderAssignmentListView(APIView):
    """GET /api/v1/rider/assignments/ — current & pending assignments for this rider."""

    permission_classes = [IsApprovedRider]

    def get(self, request):
        rider = request.user.rider_profile
        active_statuses = [
            DeliveryAssignment.Status.ASSIGNED,
            DeliveryAssignment.Status.ACCEPTED,
            DeliveryAssignment.Status.PICKED_UP,
        ]
        qs = (
            DeliveryAssignment.objects.filter(rider=rider, status__in=active_statuses)
            .select_related("order__merchant", "order__user__customer_profile")
            .prefetch_related("order__items")
            .order_by("-assigned_at")
        )
        return Response(DeliveryAssignmentSerializer(qs, many=True).data)


class RiderAssignmentDetailView(APIView):
    """
    PATCH /api/v1/rider/assignments/{id}/

    Accept, reject, mark picked_up (syncs Order -> out_for_delivery),
    or mark delivered (syncs Order -> delivered & COD -> paid).
    """

    permission_classes = [IsApprovedRider]

    def patch(self, request, assignment_id):
        rider = request.user.rider_profile
        assignment = (
            DeliveryAssignment.objects.select_related(
                "order__merchant", "order__user__customer_profile"
            )
            .filter(pk=assignment_id, rider=rider)
            .first()
        )
        if assignment is None:
            raise NotFound(
                {"code": "ASSIGNMENT_NOT_FOUND", "message": "Assignment not found."}
            )

        serializer = DeliveryAssignmentUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        next_status = serializer.validated_data["status"]

        allowed = ALLOWED_ASSIGNMENT_TRANSITIONS.get(assignment.status, [])
        if next_status not in allowed:
            return Response(
                {
                    "code": "INVALID_ASSIGNMENT_TRANSITION",
                    "message": f"Cannot move assignment from '{assignment.status}' to '{next_status}'.",
                    "current_status": assignment.status,
                    "allowed_next_statuses": allowed,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        with transaction.atomic():
            assignment.status = next_status
            update_fields = ["status", "updated_at"]
            order = assignment.order

            if next_status == DeliveryAssignment.Status.ACCEPTED:
                assignment.accepted_at = now
                update_fields.append("accepted_at")
            elif next_status == DeliveryAssignment.Status.PICKED_UP:
                assignment.picked_up_at = now
                update_fields.append("picked_up_at")
                if order.status != Order.Status.OUT_FOR_DELIVERY:
                    order.status = Order.Status.OUT_FOR_DELIVERY
                    order.save(update_fields=["status", "updated_at"])
                    OrderStatusHistory.objects.create(
                        order=order,
                        status=Order.Status.OUT_FOR_DELIVERY,
                        note="Order picked up by delivery partner.",
                    )
            elif next_status == DeliveryAssignment.Status.DELIVERED:
                assignment.delivered_at = now
                update_fields.append("delivered_at")
                order.status = Order.Status.DELIVERED
                order_fields = ["status", "updated_at"]
                if order.payment_method == Order.PaymentMethod.COD:
                    order.payment_status = Order.PaymentStatus.PAID
                    order_fields.append("payment_status")
                order.save(update_fields=order_fields)
                OrderStatusHistory.objects.create(
                    order=order,
                    status=Order.Status.DELIVERED,
                    note="Order delivered by delivery partner.",
                )

            assignment.save(update_fields=update_fields)

            if next_status == DeliveryAssignment.Status.REJECTED:
                # Best-effort auto-reassign to another online rider
                auto_assign_rider(order, exclude_rider_ids=[rider.id])

        if next_status == DeliveryAssignment.Status.DELIVERED:
            from analytics.services import complete_referral_if_pending

            complete_referral_if_pending(order.user)

        if next_status in (
            DeliveryAssignment.Status.PICKED_UP,
            DeliveryAssignment.Status.DELIVERED,
        ):
            from realtime.broadcast import broadcast_order_status

            broadcast_order_status(
                order, note=f"Order {next_status.replace('_', ' ')} by delivery partner."
            )

        return Response(
            DeliveryAssignmentSerializer(assignment).data, status=status.HTTP_200_OK
        )


class RiderLocationUpdateView(APIView):
    """
    POST /api/v1/rider/location/ — record a rider GPS ping and push it live to the customer.

    * Only an approved rider can call it; the assignment must be the rider's own and
      still active (assigned / accepted / picked up). If `assignment_id` is omitted and
      the rider has exactly one active delivery, that one is used.
    * Throttled to one ping per RIDER_LOCATION_MIN_INTERVAL_SECONDS (default 3s) per rider.
    * Pings for an active delivery are broadcast on the order's WebSocket group as
      {"type": "rider_location_update", "lat", "lng", "timestamp", ...}.
    """

    permission_classes = [IsApprovedRider]
    throttle_classes = [RiderLocationThrottle]

    def post(self, request):
        serializer = RiderLocationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rider = request.user.rider_profile
        lat = serializer.validated_data["latitude"]
        lng = serializer.validated_data["longitude"]
        assignment_id = serializer.validated_data.get("assignment_id")

        active = DeliveryAssignment.objects.filter(
            rider=rider, status__in=ACTIVE_ASSIGNMENT_STATUSES
        )
        assignment = None
        if assignment_id:
            assignment = active.filter(pk=assignment_id).first()
            if assignment is None:
                return Response(
                    {
                        "code": "INVALID_ASSIGNMENT",
                        "message": "No active delivery assignment with this id for you.",
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
        else:
            candidates = list(active.order_by("-assigned_at")[:2])
            if len(candidates) == 1:
                assignment = candidates[0]

        event = RiderLocationEvent.objects.create(
            rider=rider,
            assignment=assignment,
            latitude=lat,
            longitude=lng,
        )
        rider.last_latitude = lat
        rider.last_longitude = lng
        rider.last_location_at = event.recorded_at
        rider.save(
            update_fields=["last_latitude", "last_longitude", "last_location_at", "updated_at"]
        )
        if assignment is not None:
            from realtime.broadcast import broadcast_rider_location

            broadcast_rider_location(
                order_id=assignment.order_id,
                lat=lat,
                lng=lng,
                assignment_id=assignment.id,
            )
        return Response(
            {
                "id": event.id,
                "latitude": str(event.latitude),
                "longitude": str(event.longitude),
                "recorded_at": event.recorded_at,
                "assignment_id": assignment.id if assignment else None,
            },
            status=status.HTTP_201_CREATED,
        )


class RiderHistoryView(APIView):
    """GET /api/v1/rider/history/ — completed deliveries for this rider."""

    permission_classes = [IsApprovedRider]

    def get(self, request):
        rider = request.user.rider_profile
        qs = (
            DeliveryAssignment.objects.filter(
                rider=rider, status=DeliveryAssignment.Status.DELIVERED
            )
            .select_related("order__merchant", "order__user__customer_profile")
            .prefetch_related("order__items")
            .order_by("-delivered_at")
        )
        return Response(DeliveryAssignmentSerializer(qs, many=True).data)
