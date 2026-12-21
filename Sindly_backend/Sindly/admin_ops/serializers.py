from accounts.utils import normalize_phone_number
from catalog.models import Category, Product
from delivery.models import DeliveryAssignment, Rider
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.text import slugify
from merchant_portal.models import MerchantStaff
from merchants.models import Merchant, ServiceZone
from orders.models import Order, OrderItem, OrderStatusHistory
from rest_framework import serializers


class AdminLoginSerializer(serializers.Serializer):
    email = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True)


class AdminMerchantListSerializer(serializers.ModelSerializer):
    zone_name = serializers.CharField(source="zone.name", read_only=True, default="")
    city = serializers.CharField(source="zone.city", read_only=True, default="")
    total_orders = serializers.IntegerField(read_only=True, default=0)
    total_revenue = serializers.SerializerMethodField()

    class Meta:
        model = Merchant
        fields = [
            "id",
            "name",
            "slug",
            "status",
            "zone",
            "zone_name",
            "city",
            "address_line",
            "total_orders",
            "total_revenue",
            "created_at",
        ]

    def get_total_revenue(self, obj) -> str:
        val = getattr(obj, "total_revenue", None)
        if val is None:
            return "0.00"
        return f"{val:.2f}"


class AdminMerchantStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[Merchant.Status.ACTIVE, Merchant.Status.SUSPENDED]
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class AdminMerchantCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=180)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    address_line = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    zone = serializers.PrimaryKeyRelatedField(
        queryset=ServiceZone.objects.all(), required=False, allow_null=True
    )
    status = serializers.ChoiceField(
        choices=[Merchant.Status.ACTIVE, Merchant.Status.PENDING, Merchant.Status.SUSPENDED],
        default=Merchant.Status.ACTIVE,
    )


class AdminMerchantOnboardSerializer(serializers.Serializer):
    """Store details + first owner login, created together."""

    name = serializers.CharField(max_length=180)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    address_line = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    zone = serializers.PrimaryKeyRelatedField(queryset=ServiceZone.objects.filter(is_active=True))
    owner_email = serializers.EmailField()
    owner_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")

    def validate_owner_email(self, value):
        value = value.strip().lower()
        from django.contrib.auth import get_user_model

        User = get_user_model()
        if User.objects.filter(username__iexact=value).exists() or User.objects.filter(
            email__iexact=value
        ).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value


class AdminMerchantStaffCreateSerializer(serializers.Serializer):
    email = serializers.EmailField()
    name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    role = serializers.ChoiceField(choices=MerchantStaff.Role.choices, default=MerchantStaff.Role.OWNER)
    # Optional: leave blank and the server generates a strong random password.
    password = serializers.CharField(required=False, allow_blank=True, write_only=True, default="")

    def validate_email(self, value):
        value = value.strip().lower()
        from django.contrib.auth import get_user_model

        User = get_user_model()
        if User.objects.filter(username__iexact=value).exists() or User.objects.filter(
            email__iexact=value
        ).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_password(self, value):
        if value:
            from django.contrib.auth.password_validation import validate_password

            validate_password(value)
        return value


class AdminMerchantStaffSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    name = serializers.SerializerMethodField()

    class Meta:
        model = MerchantStaff
        fields = ["id", "username", "email", "name", "role", "is_active"]

    def get_name(self, obj) -> str:
        return f"{obj.user.first_name} {obj.user.last_name}".strip() or obj.user.username


class AdminMerchantProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True, default="")
    variant_count = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = ["id", "name", "category_name", "is_active", "variant_count"]

    def get_variant_count(self, obj) -> int:
        return obj.variants.count()


class AdminRiderSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    zone_name = serializers.CharField(source="zone.name", read_only=True, default="")
    total_deliveries = serializers.IntegerField(read_only=True, default=0)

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
            "total_deliveries",
            "last_location_at",
            "created_at",
        ]

    def get_name(self, obj) -> str:
        full = f"{obj.user.first_name} {obj.user.last_name}".strip()
        return full or obj.user.username


class AdminRiderVerifySerializer(serializers.Serializer):
    verification_status = serializers.ChoiceField(
        choices=[
            Rider.VerificationStatus.APPROVED,
            Rider.VerificationStatus.REJECTED,
            Rider.VerificationStatus.PENDING,
        ]
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class AdminRiderCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    phone_number = serializers.CharField(max_length=20)
    vehicle_type = serializers.ChoiceField(
        choices=Rider.VehicleType.choices, default=Rider.VehicleType.BIKE
    )
    zone = serializers.PrimaryKeyRelatedField(
        queryset=ServiceZone.objects.all(), required=False, allow_null=True
    )
    verification_status = serializers.ChoiceField(
        choices=Rider.VerificationStatus.choices,
        default=Rider.VerificationStatus.APPROVED,
    )

    def validate_phone_number(self, value):
        try:
            normalized = normalize_phone_number(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.message)
        if Rider.objects.filter(phone_number=normalized).exists():
            raise serializers.ValidationError("A rider with this phone number already exists.")
        return normalized


class AdminOrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product_name_snapshot",
            "variant_name_snapshot",
            "unit_price_snapshot",
            "quantity",
            "line_total",
        ]


class AdminOrderHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = ["id", "status", "note", "changed_at"]


class AdminOrderListSerializer(serializers.ModelSerializer):
    customer_phone = serializers.SerializerMethodField()
    zone_name = serializers.CharField(source="zone_name_snapshot", read_only=True)
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "merchant",
            "merchant_name_snapshot",
            "customer_phone",
            "zone_name",
            "status",
            "payment_method",
            "payment_status",
            "total_amount",
            "item_count",
            "created_at",
        ]

    def get_customer_phone(self, obj) -> str:
        profile = getattr(obj.user, "customer_profile", None)
        return profile.phone_number if profile else ""

    def get_item_count(self, obj) -> int:
        return sum(i.quantity for i in obj.items.all())


class AdminOrderDetailSerializer(AdminOrderListSerializer):
    items = AdminOrderItemSerializer(many=True, read_only=True)
    status_history = AdminOrderHistorySerializer(many=True, read_only=True)
    assigned_rider = serializers.SerializerMethodField()

    class Meta(AdminOrderListSerializer.Meta):
        fields = AdminOrderListSerializer.Meta.fields + [
            "subtotal",
            "delivery_fee",
            "address_label_snapshot",
            "address_line_snapshot",
            "landmark_snapshot",
            "city_snapshot",
            "pincode_snapshot",
            "notes",
            "items",
            "status_history",
            "assigned_rider",
            "updated_at",
        ]

    def get_assigned_rider(self, obj):
        assignment = (
            DeliveryAssignment.objects.select_related("rider__user")
            .filter(order=obj)
            .order_by("-assigned_at")
            .first()
        )
        if assignment is None:
            return None
        r = assignment.rider
        name = f"{r.user.first_name} {r.user.last_name}".strip() or r.user.username
        return {
            "assignment_id": assignment.id,
            "assignment_status": assignment.status,
            "rider_id": r.id,
            "name": name,
            "phone_number": r.phone_number,
            "vehicle_type": r.vehicle_type,
        }


class AdminOrderCancelSerializer(serializers.Serializer):
    reason = serializers.CharField(required=True, min_length=2, max_length=500)


class AdminCategorySerializer(serializers.ModelSerializer):
    product_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "slug",
            "icon_url",
            "sort_order",
            "is_active",
            "product_count",
        ]
        read_only_fields = ["id", "slug", "product_count"]

    def get_product_count(self, obj) -> int:
        annotated = getattr(obj, "product_total", None)
        return annotated if annotated is not None else obj.products.count()

    def _unique_slug(self, name, exclude_id=None):
        base = slugify(name) or "category"
        slug = base
        idx = 1
        qs = Category.objects.all()
        if exclude_id:
            qs = qs.exclude(pk=exclude_id)
        while qs.filter(slug=slug).exists():
            slug = f"{base}-{idx}"
            idx += 1
        return slug

    def create(self, validated_data):
        validated_data["slug"] = self._unique_slug(validated_data["name"])
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if "name" in validated_data and validated_data["name"] != instance.name:
            validated_data["slug"] = self._unique_slug(
                validated_data["name"], exclude_id=instance.id
            )
        return super().update(instance, validated_data)


class AdminZoneSerializer(serializers.ModelSerializer):
    merchant_count = serializers.SerializerMethodField()
    rider_count = serializers.SerializerMethodField()

    class Meta:
        model = ServiceZone
        fields = [
            "id",
            "name",
            "city",
            "is_active",
            "pincodes",
            "radius_km",
            "merchant_count",
            "rider_count",
        ]

    def get_merchant_count(self, obj) -> int:
        annotated = getattr(obj, "merchant_total", None)
        return annotated if annotated is not None else obj.merchants.count()

    def get_rider_count(self, obj) -> int:
        annotated = getattr(obj, "rider_total", None)
        return annotated if annotated is not None else obj.riders.count()
