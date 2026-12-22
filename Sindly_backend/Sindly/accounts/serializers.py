from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from merchants.models import ServiceZone
from rest_framework import serializers

from .models import CustomerAddress, CustomerProfile
from .utils import normalize_phone_number, normalize_pincode


def _normalize_email(value: str) -> str:
    email = str(value or "").strip().lower()
    try:
        validate_email(email)
    except DjangoValidationError:
        raise serializers.ValidationError("Enter a valid email address.")
    return email


def _exactly_one_identifier(attrs):
    if attrs.get("phone_number") and attrs.get("email"):
        raise serializers.ValidationError("Provide either phone_number or email, not both.")
    if not attrs.get("phone_number") and not attrs.get("email"):
        raise serializers.ValidationError("Provide an email address.")
    return attrs


class OTPRequestSerializer(serializers.Serializer):
    """Identify the user by email (current login flow) or phone number (SMS flow, kept for later)."""

    phone_number = serializers.CharField(max_length=20, required=False)
    email = serializers.CharField(max_length=254, required=False)

    def validate_phone_number(self, value):
        try:
            return normalize_phone_number(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.message)

    def validate_email(self, value):
        return _normalize_email(value)

    def validate(self, attrs):
        return _exactly_one_identifier(attrs)


class OTPVerifySerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=20, required=False)
    email = serializers.CharField(max_length=254, required=False)
    otp = serializers.CharField(min_length=4, max_length=8)

    def validate_phone_number(self, value):
        try:
            return normalize_phone_number(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.message)

    def validate_email(self, value):
        return _normalize_email(value)

    def validate_otp(self, value):
        cleaned = str(value).strip()
        if not cleaned.isdigit():
            raise serializers.ValidationError("OTP must contain digits only.")
        return cleaned

    def validate(self, attrs):
        return _exactly_one_identifier(attrs)


class UserProfileSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    phone_number = serializers.CharField(read_only=True)
    phone_verified = serializers.BooleanField(read_only=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)

    def to_representation(self, instance):
        user = instance
        profile, _ = CustomerProfile.objects.get_or_create(user=user)
        return {
            "id": user.id,
            "phone_number": profile.phone_number,
            "phone_verified": profile.phone_verified,
            "email_verified": bool(profile.email),
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
        }

    def update(self, instance, validated_data):
        updated_fields = []
        for field in ("first_name", "last_name", "email"):
            if field in validated_data:
                setattr(instance, field, validated_data[field].strip())
                updated_fields.append(field)
        if updated_fields:
            instance.save(update_fields=updated_fields)
        return instance


class ServiceZoneSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceZone
        fields = ["id", "name", "city"]


class CustomerAddressSerializer(serializers.ModelSerializer):
    zone_name = serializers.CharField(source="zone.name", read_only=True, default="")
    zone = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = CustomerAddress
        fields = [
            "id",
            "label",
            "address_line",
            "landmark",
            "city",
            "pincode",
            "latitude",
            "longitude",
            "zone",
            "zone_name",
            "is_default",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "zone", "zone_name", "created_at", "updated_at"]

    def validate_pincode(self, value):
        try:
            return normalize_pincode(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.message)

    def validate(self, attrs):
        instance = self.instance
        pincode = attrs.get("pincode", instance.pincode if instance else None)
        latitude = attrs.get("latitude", instance.latitude if instance else None)
        longitude = attrs.get("longitude", instance.longitude if instance else None)

        if (latitude is None) != (longitude is None):
            raise serializers.ValidationError(
                {
                    "code": "INVALID_COORDINATES",
                    "message": "Provide both latitude and longitude together, or leave both blank.",
                }
            )

        if latitude is not None and not (-90 <= float(latitude) <= 90):
            raise serializers.ValidationError({"latitude": "Latitude must be between -90 and 90."})
        if longitude is not None and not (-180 <= float(longitude) <= 180):
            raise serializers.ValidationError({"longitude": "Longitude must be between -180 and 180."})

        zone = ServiceZone.find_matching_zone(
            pincode=pincode, latitude=latitude, longitude=longitude
        )
        if zone is None:
            raise serializers.ValidationError(
                {
                    "code": "ZONE_NOT_SERVICEABLE",
                    "message": "Sorry, Sindly does not deliver to this pincode or location yet.",
                    "pincode": pincode,
                }
            )
        attrs["zone"] = zone
        return attrs
