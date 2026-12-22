from accounts.serializers import _exactly_one_identifier, _normalize_email
from accounts.utils import normalize_phone_number
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import DeliveryAssignment, Rider
from .payout import delivery_distance_km, rider_earning


class RiderLoginSerializer(serializers.Serializer):
    """Rider logs in with the OTP emailed to the address on their account (or, legacy, a phone OTP)."""

    phone_number = serializers.CharField(max_length=20, required=False)
    email = serializers.CharField(max_length=254, required=False)
    otp = serializers.CharField(min_length=4, max_length=8)

    def validate_email(self, value):
        return _normalize_email(value)

    def validate(self, attrs):
        return _exactly_one_identifier(attrs)

    def validate_phone_number(self, value):
        try:
            return normalize_phone_number(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.message)

    def validate_otp(self, value):
        cleaned = str(value).strip()
        if not cleaned.isdigit():
            raise serializers.ValidationError("OTP must contain digits only.")
        return cleaned


class RiderProfileSerializer(serializers.ModelSerializer):
    zone_name = serializers.CharField(source="zone.name", read_only=True, default="")
    name = serializers.SerializerMethodField()

    class Meta:
        model = Rider
        fields = [
            "id",
            "name",
            "phone_number",
            "vehicle_type",
            "verification_status",
            "is_online",
            "zone",
            "zone_name",
            "last_latitude",
            "last_longitude",
            "last_location_at",
        ]

    def get_name(self, obj) -> str:
        full = f"{obj.user.first_name} {obj.user.last_name}".strip()
        return full or f"Rider {obj.phone_number[-4:]}"


class RiderDutyStatusSerializer(serializers.Serializer):
    is_online = serializers.BooleanField(required=True)


class RiderLocationSerializer(serializers.Serializer):
    latitude = serializers.DecimalField(max_digits=9, decimal_places=6)
    longitude = serializers.DecimalField(max_digits=9, decimal_places=6)
    assignment_id = serializers.IntegerField(required=False, allow_null=True)

    def validate_latitude(self, value):
        if not (-90 <= float(value) <= 90):
            raise serializers.ValidationError("Latitude must be between -90 and 90.")
        return value

    def validate_longitude(self, value):
        if not (-180 <= float(value) <= 180):
            raise serializers.ValidationError("Longitude must be between -180 and 180.")
        return value


class DeliveryAssignmentUpdateSerializer(serializers.Serializer):
    ACTION_CHOICES = ("accept", "reject", "picked_up", "delivered")
    status = serializers.ChoiceField(
        choices=[
            ("accepted", "Accepted"),
            ("rejected", "Rejected"),
            ("picked_up", "Picked up"),
            ("delivered", "Delivered"),
        ]
    )


class DeliveryAssignmentSerializer(serializers.ModelSerializer):
    order_id = serializers.IntegerField(source="order.id", read_only=True)
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    order_status = serializers.CharField(source="order.status", read_only=True)
    payment_method = serializers.CharField(source="order.payment_method", read_only=True)
    payment_status = serializers.CharField(source="order.payment_status", read_only=True)
    total_amount = serializers.DecimalField(
        source="order.total_amount", max_digits=10, decimal_places=2, read_only=True
    )
    items_count = serializers.SerializerMethodField()
    merchant_name = serializers.CharField(
        source="order.merchant_name_snapshot", read_only=True
    )
    merchant_address = serializers.CharField(
        source="order.merchant.address_line", read_only=True, default=""
    )
    merchant_latitude = serializers.DecimalField(
        source="order.merchant.latitude",
        max_digits=9,
        decimal_places=6,
        read_only=True,
        default=None,
    )
    merchant_longitude = serializers.DecimalField(
        source="order.merchant.longitude",
        max_digits=9,
        decimal_places=6,
        read_only=True,
        default=None,
    )
    customer_address = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()
    rider_earning = serializers.SerializerMethodField()
    customer_phone = serializers.SerializerMethodField()
    customer_latitude = serializers.DecimalField(
        source="order.latitude_snapshot",
        max_digits=9,
        decimal_places=6,
        read_only=True,
        default=None,
    )
    customer_longitude = serializers.DecimalField(
        source="order.longitude_snapshot",
        max_digits=9,
        decimal_places=6,
        read_only=True,
        default=None,
    )

    class Meta:
        model = DeliveryAssignment
        fields = [
            "id",
            "status",
            "assigned_at",
            "accepted_at",
            "picked_up_at",
            "delivered_at",
            "order_id",
            "order_number",
            "order_status",
            "payment_method",
            "payment_status",
            "total_amount",
            "items_count",
            "merchant_name",
            "merchant_address",
            "merchant_latitude",
            "merchant_longitude",
            "customer_address",
            "customer_phone",
            "customer_latitude",
            "customer_longitude",
            "distance_km",
            "rider_earning",
        ]

    def get_distance_km(self, obj):
        return delivery_distance_km(obj.order)

    def get_rider_earning(self, obj) -> str:
        return str(rider_earning(delivery_distance_km(obj.order)))

    def get_items_count(self, obj) -> int:
        return sum(i.quantity for i in obj.order.items.all())

    def get_customer_address(self, obj) -> str:
        parts = [obj.order.address_line_snapshot]
        if obj.order.landmark_snapshot:
            parts.append(f"Near {obj.order.landmark_snapshot}")
        parts.append(f"{obj.order.city_snapshot} - {obj.order.pincode_snapshot}")
        return ", ".join(p for p in parts if p)

    def get_customer_phone(self, obj) -> str:
        profile = getattr(obj.order.user, "customer_profile", None)
        return profile.phone_number if profile else ""
