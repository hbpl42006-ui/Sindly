from rest_framework import serializers

from .models import Announcement, Coupon


class CouponSerializer(serializers.ModelSerializer):
    usage_count = serializers.SerializerMethodField()
    merchant_name = serializers.CharField(
        source="applicable_merchant.name", read_only=True, default="Platform-wide"
    )

    class Meta:
        model = Coupon
        fields = [
            "id",
            "code",
            "discount_type",
            "discount_value",
            "min_order_value",
            "max_discount_cap",
            "valid_from",
            "valid_until",
            "usage_limit_per_user",
            "total_usage_limit",
            "applicable_merchant",
            "merchant_name",
            "is_active",
            "usage_count",
            "created_at",
        ]
        read_only_fields = ["id", "usage_count", "merchant_name", "created_at"]

    def get_usage_count(self, obj) -> int:
        annotated = getattr(obj, "usage_total", None)
        return annotated if annotated is not None else obj.usages.count()

    def validate(self, attrs):
        inst = self.instance
        dtype = attrs.get("discount_type", getattr(inst, "discount_type", None))
        value = attrs.get("discount_value", getattr(inst, "discount_value", None))
        if value is not None and value <= 0:
            raise serializers.ValidationError({"discount_value": "Must be greater than 0."})
        if dtype == Coupon.DiscountType.PERCENTAGE and value is not None and value > 100:
            raise serializers.ValidationError(
                {"discount_value": "Percentage cannot exceed 100."}
            )
        vf = attrs.get("valid_from", getattr(inst, "valid_from", None))
        vu = attrs.get("valid_until", getattr(inst, "valid_until", None))
        if vf and vu and vu <= vf:
            raise serializers.ValidationError(
                {"valid_until": "Must be later than valid_from."}
            )
        return attrs

    def validate_code(self, value):
        value = str(value).strip().upper()
        qs = Coupon.objects.filter(code__iexact=value)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A coupon with this code already exists.")
        return value


class AdminCouponSerializer(CouponSerializer):
    """Platform-wide coupons only: applicable_merchant is never writable."""

    class Meta(CouponSerializer.Meta):
        read_only_fields = CouponSerializer.Meta.read_only_fields + ["applicable_merchant"]


class MerchantCouponSerializer(CouponSerializer):
    """Store coupons: scope is forced to the staff member's merchant."""

    class Meta(CouponSerializer.Meta):
        read_only_fields = CouponSerializer.Meta.read_only_fields + ["applicable_merchant"]


class AnnouncementSerializer(serializers.ModelSerializer):
    zone_name = serializers.CharField(source="zone.name", read_only=True, default="")

    class Meta:
        model = Announcement
        fields = [
            "id",
            "title",
            "message",
            "image_url",
            "target_audience",
            "zone",
            "zone_name",
            "valid_from",
            "valid_until",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "zone_name", "created_at"]


    def validate(self, attrs):
        inst = self.instance
        audience = attrs.get("target_audience", getattr(inst, "target_audience", None))
        zone = attrs["zone"] if "zone" in attrs else getattr(inst, "zone", None)
        if audience == Announcement.Audience.SPECIFIC_ZONE and zone is None:
            raise serializers.ValidationError(
                {"zone": "A zone is required for zone-targeted announcements."}
            )
        if audience == Announcement.Audience.ALL:
            attrs["zone"] = None
        vf = attrs.get("valid_from", getattr(inst, "valid_from", None))
        vu = attrs.get("valid_until", getattr(inst, "valid_until", None))
        if vf and vu and vu <= vf:
            raise serializers.ValidationError(
                {"valid_until": "Must be later than valid_from."}
            )
        return attrs
