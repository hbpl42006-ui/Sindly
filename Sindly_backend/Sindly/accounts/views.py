import logging
import secrets
import uuid
from datetime import timedelta

from cart.models import Cart
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.utils import timezone
from merchants.models import ServiceZone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .email import EmailDeliveryError, send_otp_email
from .models import CustomerAddress, CustomerProfile, EmailOTP, GuestIdentity, PhoneOTP
from .serializers import (
    CustomerAddressSerializer,
    OTPRequestSerializer,
    OTPVerifySerializer,
    ServiceZoneSummarySerializer,
    UserProfileSerializer,
)
from .sms import SMSDeliveryError, get_sms_backend
from .throttles import OTPEmailThrottle, OTPIPThrottle, OTPPhoneThrottle
from .utils import normalize_pincode

logger = logging.getLogger(__name__)
User = get_user_model()


def _generate_otp(length: int) -> str:
    upper = 10**length
    return f"{secrets.randbelow(upper):0{length}d}"


def _guest_cart_item_count(raw_guest_id: str) -> int:
    if not raw_guest_id:
        return 0
    try:
        token = uuid.UUID(str(raw_guest_id))
    except (ValueError, AttributeError):
        return 0
    guest = GuestIdentity.objects.filter(token=token).first()
    if guest is None:
        return 0
    guest_cart = Cart.objects.filter(owner_guest=guest, status=Cart.Status.ACTIVE).first()
    if guest_cart is None:
        return 0
    return sum(item.quantity for item in guest_cart.items.all())


class OTPRequestView(APIView):
    """
    POST /api/v1/auth/otp/request/

    Generates a 6-digit OTP for the given phone number. In development
    mode (OTP_LOG_TO_CONSOLE=True), the OTP is printed to the backend
    console so no external SMS gateway is required yet.
    """

    permission_classes = [AllowAny]
    throttle_classes = [OTPPhoneThrottle, OTPEmailThrottle, OTPIPThrottle]

    def throttled(self, request, wait):
        retry_after = int(wait or 0) + 1
        exc = APIException(
            {
                "code": "OTP_RATE_LIMITED",
                "message": f"Too many OTP requests. Please try again in {retry_after}s.",
            }
        )
        exc.status_code = status.HTTP_429_TOO_MANY_REQUESTS
        exc.wait = wait  # DRF turns this into a Retry-After header
        raise exc

    def _post_email(self, email):
        return _email_otp_request(email)

    def post(self, request):
        serializer = OTPRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if "email" in serializer.validated_data:
            return self._post_email(serializer.validated_data["email"])
        phone_number = serializer.validated_data["phone_number"]

        now = timezone.now()
        cooldown = getattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 30)
        if cooldown > 0:
            latest = PhoneOTP.objects.filter(phone_number=phone_number).first()
            if latest is not None:
                elapsed = (now - latest.created_at).total_seconds()
                if elapsed < cooldown:
                    retry_after = int(cooldown - elapsed) + 1
                    return Response(
                        {
                            "code": "OTP_RATE_LIMITED",
                            "message": f"Please wait {retry_after}s before requesting another OTP.",
                            "retry_after_seconds": retry_after,
                        },
                        status=status.HTTP_429_TOO_MANY_REQUESTS,
                    )

        length = getattr(settings, "OTP_LENGTH", 6)
        expiry_minutes = getattr(settings, "OTP_EXPIRY_MINUTES", 5)
        max_attempts = getattr(settings, "OTP_MAX_ATTEMPTS", 5)
        code = _generate_otp(length)

        with transaction.atomic():
            PhoneOTP.objects.filter(
                phone_number=phone_number, consumed_at__isnull=True
            ).update(consumed_at=now)
            PhoneOTP.objects.create(
                phone_number=phone_number,
                code_hash=make_password(code),
                expires_at=now + timedelta(minutes=expiry_minutes),
                max_attempts=max_attempts,
            )

        try:
            get_sms_backend().send_otp(phone_number, code, expiry_minutes)
        except SMSDeliveryError:
            logger.exception("OTP SMS delivery failed for phone ending in %s", phone_number[-4:])
            return Response(
                {
                    "code": "SMS_SEND_FAILED",
                    "message": "We couldn't send the OTP right now. Please try again shortly.",
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        logger.info("OTP issued for phone ending in %s", phone_number[-4:])

        return Response(
            {
                "phone_number": phone_number,
                "expires_in_seconds": expiry_minutes * 60,
                "resend_cooldown_seconds": cooldown,
                "message": "OTP sent successfully.",
            },
            status=status.HTTP_200_OK,
        )


def _email_otp_request(email: str) -> Response:
    """Issue and email a login OTP (same cooldown/expiry/attempt rules as the phone flow)."""
    now = timezone.now()
    cooldown = getattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 30)
    if cooldown > 0:
        latest = EmailOTP.objects.filter(email=email).first()
        if latest is not None:
            elapsed = (now - latest.created_at).total_seconds()
            if elapsed < cooldown:
                retry_after = int(cooldown - elapsed) + 1
                return Response(
                    {
                        "code": "OTP_RATE_LIMITED",
                        "message": f"Please wait {retry_after}s before requesting another OTP.",
                        "retry_after_seconds": retry_after,
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )

    expiry_minutes = getattr(settings, "OTP_EXPIRY_MINUTES", 5)
    code = _generate_otp(getattr(settings, "OTP_LENGTH", 6))
    with transaction.atomic():
        EmailOTP.objects.filter(email=email, consumed_at__isnull=True).update(consumed_at=now)
        EmailOTP.objects.create(
            email=email,
            code_hash=make_password(code),
            expires_at=now + timedelta(minutes=expiry_minutes),
            max_attempts=getattr(settings, "OTP_MAX_ATTEMPTS", 5),
        )
    try:
        send_otp_email(email, code, expiry_minutes)
    except EmailDeliveryError:
        logger.exception("OTP email delivery failed")
        return Response(
            {"code": "EMAIL_SEND_FAILED", "message": "We couldn't send the OTP email right now. Please try again shortly."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    logger.info("Email OTP issued")
    return Response(
        {
            "email": email,
            "expires_in_seconds": expiry_minutes * 60,
            "resend_cooldown_seconds": cooldown,
            "message": "OTP sent to your email.",
        },
        status=status.HTTP_200_OK,
    )


def _email_otp_verify(request, email: str, otp_code: str) -> Response:
    record = (
        EmailOTP.objects.filter(email=email, consumed_at__isnull=True).order_by("-created_at").first()
    )
    if record is None:
        return Response(
            {"code": "OTP_NOT_FOUND", "message": "No active OTP found for this email. Please request a new one."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if record.is_expired:
        return Response(
            {"code": "OTP_EXPIRED", "message": "This OTP has expired. Please request a new one."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if record.attempts >= record.max_attempts:
        return Response(
            {"code": "OTP_MAX_ATTEMPTS", "message": "Too many incorrect attempts. Please request a new OTP."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not check_password(otp_code, record.code_hash):
        record.attempts += 1
        record.save(update_fields=["attempts", "updated_at"])
        return Response(
            {
                "code": "OTP_INVALID",
                "message": "Incorrect OTP. Please try again.",
                "attempts_remaining": max(0, record.max_attempts - record.attempts),
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        record.consumed_at = timezone.now()
        record.save(update_fields=["consumed_at", "updated_at"])
        # Customers are identified ONLY by CustomerProfile.email (set here, after proving
        # inbox access) so a staff/admin user who happens to share the address is never
        # reachable through the customer OTP flow.
        profile = CustomerProfile.objects.select_related("user").filter(email=email).first()
        is_new_user = profile is None
        if is_new_user:
            user = User.objects.create(username=f"email_{uuid.uuid4().hex}", email=email)
            user.set_unusable_password()
            user.save(update_fields=["password"])
            profile = CustomerProfile.objects.create(user=user, email=email)
        else:
            user = profile.user

    refresh = RefreshToken.for_user(user)
    guest_item_count = _guest_cart_item_count(request.headers.get("X-Guest-Id") or request.data.get("guest_id"))
    return Response(
        {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "is_new_user": is_new_user,
            "user": UserProfileSerializer(user).data,
            "has_guest_cart": guest_item_count > 0,
            "guest_cart_item_count": guest_item_count,
        },
        status=status.HTTP_200_OK,
    )


class OTPVerifyView(APIView):
    """
    POST /api/v1/auth/otp/verify/

    Verifies the OTP for the given phone number, creates the User and
    CustomerProfile if this is a new phone number, and returns JWT
    access + refresh tokens.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = OTPVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if "email" in serializer.validated_data:
            return _email_otp_verify(request, serializer.validated_data["email"], serializer.validated_data["otp"])
        phone_number = serializer.validated_data["phone_number"]
        otp_code = serializer.validated_data["otp"]

        record = (
            PhoneOTP.objects.filter(phone_number=phone_number, consumed_at__isnull=True)
            .order_by("-created_at")
            .first()
        )
        if record is None:
            return Response(
                {
                    "code": "OTP_NOT_FOUND",
                    "message": "No active OTP found for this phone number. Please request a new one.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if record.is_expired:
            return Response(
                {
                    "code": "OTP_EXPIRED",
                    "message": "This OTP has expired. Please request a new one.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if record.attempts >= record.max_attempts:
            return Response(
                {
                    "code": "OTP_MAX_ATTEMPTS",
                    "message": "Too many incorrect attempts. Please request a new OTP.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not check_password(otp_code, record.code_hash):
            record.attempts += 1
            record.save(update_fields=["attempts", "updated_at"])
            remaining = max(0, record.max_attempts - record.attempts)
            return Response(
                {
                    "code": "OTP_INVALID",
                    "message": "Incorrect OTP. Please try again.",
                    "attempts_remaining": remaining,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            record.consumed_at = timezone.now()
            record.save(update_fields=["consumed_at", "updated_at"])

            profile = (
                CustomerProfile.objects.select_related("user")
                .filter(phone_number=phone_number)
                .first()
            )
            is_new_user = profile is None
            if is_new_user:
                digits = phone_number.lstrip("+")
                username = f"phone_{digits}"
                # Handle theoretical username collision safely.
                suffix = 1
                while User.objects.filter(username=username).exists():
                    username = f"phone_{digits}_{suffix}"
                    suffix += 1
                user = User.objects.create(username=username)
                user.set_unusable_password()
                user.save(update_fields=["password"])
                profile = CustomerProfile.objects.create(
                    user=user,
                    phone_number=phone_number,
                    phone_verified=True,
                )
            else:
                user = profile.user
                if not profile.phone_verified:
                    profile.phone_verified = True
                    profile.save(update_fields=["phone_verified", "updated_at"])

        refresh = RefreshToken.for_user(user)
        raw_guest_id = request.headers.get("X-Guest-Id") or request.data.get("guest_id")
        guest_item_count = _guest_cart_item_count(raw_guest_id)

        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "is_new_user": is_new_user,
                "user": UserProfileSerializer(user).data,
                "has_guest_cart": guest_item_count > 0,
                "guest_cart_item_count": guest_item_count,
            },
            status=status.HTTP_200_OK,
        )


class MeView(APIView):
    """
    GET   /api/v1/auth/me/ — return authenticated user's profile
    PATCH /api/v1/auth/me/ — update basic profile fields (name, email)
    """

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserProfileSerializer(request.user).data)

    def patch(self, request):
        serializer = UserProfileSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserProfileSerializer(request.user).data)


class CustomerAddressViewSet(viewsets.ModelViewSet):
    """
    Full CRUD for the authenticated user's delivery addresses plus
    POST /api/v1/addresses/{id}/set-default/.
    """

    serializer_class = CustomerAddressSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return CustomerAddress.objects.filter(user=self.request.user).select_related("zone")

    def perform_create(self, serializer):
        with transaction.atomic():
            has_existing = CustomerAddress.objects.filter(user=self.request.user).exists()
            is_default = serializer.validated_data.get("is_default", False) or not has_existing
            if is_default:
                CustomerAddress.objects.filter(
                    user=self.request.user, is_default=True
                ).update(is_default=False)
            serializer.save(user=self.request.user, is_default=is_default)

    def perform_update(self, serializer):
        with transaction.atomic():
            instance = serializer.instance
            requested_default = serializer.validated_data.get("is_default", instance.is_default)
            if requested_default and not instance.is_default:
                CustomerAddress.objects.filter(
                    user=self.request.user, is_default=True
                ).exclude(pk=instance.pk).update(is_default=False)
            serializer.save(is_default=requested_default)

    def perform_destroy(self, instance):
        with transaction.atomic():
            was_default = instance.is_default
            user = instance.user
            instance.delete()
            if was_default:
                replacement = (
                    CustomerAddress.objects.filter(user=user)
                    .order_by("-updated_at")
                    .first()
                )
                if replacement is not None:
                    replacement.is_default = True
                    replacement.save(update_fields=["is_default", "updated_at"])

    @action(detail=True, methods=["post"], url_path="set-default")
    def set_default(self, request, pk=None):
        address = self.get_object()
        with transaction.atomic():
            CustomerAddress.objects.filter(
                user=request.user, is_default=True
            ).exclude(pk=address.pk).update(is_default=False)
            if not address.is_default:
                address.is_default = True
                address.save(update_fields=["is_default", "updated_at"])
        return Response(self.get_serializer(address).data, status=status.HTTP_200_OK)


class ServiceZoneCheckView(APIView):
    """
    GET /api/v1/service-zones/check/?pincode=226001&lat=...&lng=...

    Public helper allowing the client to check serviceability before
    submitting an address form.
    """

    permission_classes = [AllowAny]

    def get(self, request):
        raw_pincode = request.query_params.get("pincode", "").strip()
        raw_lat = request.query_params.get("lat")
        raw_lng = request.query_params.get("lng")

        pincode = None
        if raw_pincode:
            try:
                pincode = normalize_pincode(raw_pincode)
            except Exception:
                raise ValidationError({"pincode": "Enter a valid 6-digit pincode."})

        latitude = longitude = None
        if raw_lat is not None or raw_lng is not None:
            if raw_lat is None or raw_lng is None:
                raise ValidationError({"detail": "Provide both lat and lng together."})
            try:
                latitude = float(raw_lat)
                longitude = float(raw_lng)
            except ValueError:
                raise ValidationError({"detail": "lat and lng must be valid numbers."})

        if pincode is None and latitude is None:
            raise ValidationError({"detail": "Provide pincode or lat/lng query parameters."})

        zone = ServiceZone.find_matching_zone(
            pincode=pincode, latitude=latitude, longitude=longitude
        )
        return Response(
            {
                "serviceable": zone is not None,
                "zone": ServiceZoneSummarySerializer(zone).data if zone else None,
            }
        )


class PushRegisterView(APIView):
    """POST /api/v1/push/register/ {token, app, platform} — register this device for notifications.
    DELETE with {token} unregisters it (call on logout)."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        from .models import PushDevice

        token = str(request.data.get("token", "")).strip()
        if not token.startswith(("ExponentPushToken[", "ExpoPushToken[")) or len(token) > 255:
            raise ValidationError({"token": "Invalid push token."})
        app = request.data.get("app") if request.data.get("app") in ("customer", "rider", "merchant") else "customer"
        PushDevice.objects.update_or_create(
            token=token,
            defaults={"user": request.user, "app": app, "platform": str(request.data.get("platform", ""))[:16]},
        )
        return Response({"registered": True})

    def delete(self, request):
        from .models import PushDevice

        PushDevice.objects.filter(token=str(request.data.get("token", "")), user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
