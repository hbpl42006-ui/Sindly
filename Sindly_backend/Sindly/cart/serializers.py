from django.db.models import prefetch_related_objects
from rest_framework import serializers

from .models import Cart, CartItem


class CartItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="variant.product.id", read_only=True)
    product_name = serializers.CharField(source="variant.product.name", read_only=True)
    product_image_url = serializers.CharField(
        source="variant.product.image_url", read_only=True
    )
    variant_id = serializers.IntegerField(source="variant.id", read_only=True)
    variant_name = serializers.CharField(source="variant.name", read_only=True)
    # Authoritative current price — always re-read from ProductVariant,
    # never trusted from the client (documentation section 7.4).
    unit_price = serializers.DecimalField(
        source="variant.price", max_digits=10, decimal_places=2, read_only=True
    )
    line_total = serializers.SerializerMethodField()
    is_available = serializers.SerializerMethodField()
    price_changed = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = [
            "id",
            "product_id",
            "product_name",
            "product_image_url",
            "variant_id",
            "variant_name",
            "quantity",
            "unit_price",
            "line_total",
            "is_available",
            "price_changed",
        ]

    def get_line_total(self, obj):
        return str(obj.variant.price * obj.quantity)

    def get_is_available(self, obj) -> bool:
        inventory = getattr(obj.variant, "inventory", None)
        return bool(
            obj.variant.is_purchasable
            and inventory
            and inventory.has_stock_for(obj.quantity)
        )

    def get_price_changed(self, obj) -> bool:
        return obj.variant.price != obj.unit_price_snapshot


class CartSerializer(serializers.ModelSerializer):
    def to_representation(self, instance):
        # One batched fetch instead of variant/inventory queries per cart line.
        prefetch_related_objects([instance], "items__variant__inventory", "items__variant__product")
        return super().to_representation(instance)

    items = CartItemSerializer(many=True, read_only=True)
    merchant_id = serializers.IntegerField(source="merchant.id", read_only=True, default=None)
    merchant_name = serializers.CharField(
        source="merchant.name", read_only=True, default=""
    )
    subtotal = serializers.SerializerMethodField()
    total_quantity = serializers.SerializerMethodField()
    distinct_item_count = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = [
            "id",
            "status",
            "merchant_id",
            "merchant_name",
            "items",
            "subtotal",
            "total_quantity",
            "distinct_item_count",
        ]

    def get_subtotal(self, obj):
        total = sum((item.variant.price * item.quantity for item in obj.items.all()), start=0)
        return str(total)

    def get_total_quantity(self, obj) -> int:
        return sum(item.quantity for item in obj.items.all())

    def get_distinct_item_count(self, obj) -> int:
        return obj.items.count()


class AddCartItemSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(required=False)
    variant_id = serializers.IntegerField(required=True)
    quantity = serializers.IntegerField(min_value=1, default=1)


class UpdateCartItemSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, required=True)


class MergeCartSerializer(serializers.Serializer):
    RESOLUTION_CHOICES = ("merge", "keep_user", "replace_with_guest")

    guest_id = serializers.UUIDField(required=False)
    resolution = serializers.ChoiceField(
        choices=RESOLUTION_CHOICES, default="merge"
    )
