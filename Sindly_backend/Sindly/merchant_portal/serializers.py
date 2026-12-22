from catalog.models import Category, Product, ProductVariant
from django.db import transaction
from django.utils.text import slugify
from inventory.models import Inventory
from orders.models import Order, OrderItem, OrderStatusHistory
from rest_framework import serializers

from .models import MerchantStaff

ALLOWED_STATUS_TRANSITIONS = {
    Order.Status.PLACED: [Order.Status.CONFIRMED, Order.Status.CANCELLED],
    Order.Status.CONFIRMED: [Order.Status.PREPARING, Order.Status.CANCELLED],
    Order.Status.PREPARING: [Order.Status.READY, Order.Status.CANCELLED],
    Order.Status.READY: [Order.Status.OUT_FOR_DELIVERY, Order.Status.CANCELLED],
    Order.Status.OUT_FOR_DELIVERY: [Order.Status.DELIVERED, Order.Status.CANCELLED],
    Order.Status.DELIVERED: [],
    Order.Status.CANCELLED: [],
}


class MerchantLoginSerializer(serializers.Serializer):
    email = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True)


class MerchantStaffSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    first_name = serializers.CharField(source="user.first_name", read_only=True)
    last_name = serializers.CharField(source="user.last_name", read_only=True)
    merchant_id = serializers.IntegerField(source="merchant.id", read_only=True)
    merchant_name = serializers.CharField(source="merchant.name", read_only=True)

    class Meta:
        model = MerchantStaff
        fields = [
            "id",
            "user_id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "merchant_id",
            "merchant_name",
            "is_active",
        ]


class MerchantOrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product_name_snapshot",
            "variant_name_snapshot",
            "sku_snapshot",
            "unit_price_snapshot",
            "quantity",
            "line_total",
        ]


class MerchantOrderHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = ["id", "status", "note", "changed_at"]


class MerchantOrderSerializer(serializers.ModelSerializer):
    items = MerchantOrderItemSerializer(many=True, read_only=True)
    status_history = MerchantOrderHistorySerializer(many=True, read_only=True)
    allowed_next_statuses = serializers.SerializerMethodField()
    total_quantity = serializers.SerializerMethodField()
    customer_phone = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "status",
            "allowed_next_statuses",
            "payment_method",
            "payment_status",
            "subtotal",
            "delivery_fee",
            "total_amount",
            "address_label_snapshot",
            "address_line_snapshot",
            "landmark_snapshot",
            "city_snapshot",
            "pincode_snapshot",
            "zone_name_snapshot",
            "notes",
            "customer_phone",
            "total_quantity",
            "items",
            "status_history",
            "created_at",
            "updated_at",
        ]

    def get_allowed_next_statuses(self, obj):
        return ALLOWED_STATUS_TRANSITIONS.get(obj.status, [])

    def get_total_quantity(self, obj) -> int:
        return sum(i.quantity for i in obj.items.all())

    def get_customer_phone(self, obj) -> str:
        profile = getattr(obj.user, "customer_profile", None)
        return profile.phone_number if profile else ""


class MerchantOrderStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)
    note = serializers.CharField(required=False, allow_blank=True, max_length=255, default="")


class MerchantInventoryUpdateSerializer(serializers.Serializer):
    quantity_available = serializers.IntegerField(min_value=0, required=False)
    is_in_stock = serializers.BooleanField(required=False)


class MerchantVariantSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)
    quantity_available = serializers.SerializerMethodField()
    is_in_stock = serializers.SerializerMethodField()
    initial_stock = serializers.IntegerField(min_value=0, write_only=True, required=False, default=0)

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "name",
            "sku",
            "price",
            "is_active",
            "sort_order",
            "quantity_available",
            "is_in_stock",
            "initial_stock",
        ]

    def get_quantity_available(self, obj) -> int:
        inv = getattr(obj, "inventory", None)
        return inv.quantity_available if inv else 0

    def get_is_in_stock(self, obj) -> bool:
        inv = getattr(obj, "inventory", None)
        return bool(inv.is_in_stock) if inv else False


class MerchantProductSerializer(serializers.ModelSerializer):
    variants = MerchantVariantSerializer(many=True, required=False)
    category_name = serializers.CharField(source="category.name", read_only=True, default="")
    category = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), required=False, allow_null=True
    )

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "category",
            "category_name",
            "image_url",
            "is_active",
            "variants",
            "created_at",
            "updated_at",
        ]
        # image_url is set only by the upload endpoint, never from request text.
        read_only_fields = ["id", "slug", "image_url", "created_at", "updated_at"]

    def _build_unique_slug(self, merchant, name, exclude_id=None):
        base = slugify(name) or "product"
        slug = base
        idx = 1
        qs = Product.objects.filter(merchant=merchant)
        if exclude_id:
            qs = qs.exclude(pk=exclude_id)
        while qs.filter(slug=slug).exists():
            slug = f"{base}-{idx}"
            idx += 1
        return slug

    def create(self, validated_data):
        variants_data = validated_data.pop("variants", [])
        merchant = self.context["merchant"]
        with transaction.atomic():
            slug = self._build_unique_slug(merchant, validated_data["name"])
            product = Product.objects.create(merchant=merchant, slug=slug, **validated_data)
            for v_data in variants_data:
                initial_stock = v_data.pop("initial_stock", 0)
                v_data.pop("id", None)
                variant = ProductVariant.objects.create(product=product, **v_data)
                Inventory.objects.create(
                    variant=variant,
                    quantity_available=initial_stock,
                    is_in_stock=initial_stock > 0,
                )
        return product

    def update(self, instance, validated_data):
        variants_data = validated_data.pop("variants", None)
        with transaction.atomic():
            if "name" in validated_data and validated_data["name"] != instance.name:
                instance.slug = self._build_unique_slug(
                    instance.merchant, validated_data["name"], exclude_id=instance.id
                )
            for attr, val in validated_data.items():
                setattr(instance, attr, val)
            instance.save()

            if variants_data is not None:
                for v_data in variants_data:
                    initial_stock = v_data.pop("initial_stock", None)
                    vid = v_data.pop("id", None)
                    if vid:
                        variant = instance.variants.filter(pk=vid).first()
                        if variant is not None:
                            for attr, val in v_data.items():
                                setattr(variant, attr, val)
                            variant.save()
                            if initial_stock is not None:
                                Inventory.objects.update_or_create(
                                    variant=variant,
                                    defaults={
                                        "quantity_available": initial_stock,
                                        "is_in_stock": initial_stock > 0,
                                    },
                                )
                    else:
                        variant = ProductVariant.objects.create(product=instance, **v_data)
                        qty = initial_stock if initial_stock is not None else 0
                        Inventory.objects.create(
                            variant=variant,
                            quantity_available=qty,
                            is_in_stock=qty > 0,
                        )
        return instance
