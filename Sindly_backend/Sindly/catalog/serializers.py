from rest_framework import serializers

from .models import Category, Product, ProductVariant


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug", "icon_url", "sort_order"]


class ProductVariantSerializer(serializers.ModelSerializer):
    in_stock = serializers.SerializerMethodField()
    quantity_available = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "name",
            "sku",
            "price",
            "is_active",
            "in_stock",
            "quantity_available",
        ]

    def get_in_stock(self, obj) -> bool:
        inventory = getattr(obj, "inventory", None)
        return bool(inventory and inventory.is_in_stock and inventory.quantity_available > 0)

    def get_quantity_available(self, obj) -> int:
        inventory = getattr(obj, "inventory", None)
        return inventory.quantity_available if inventory else 0


class ProductListSerializer(serializers.ModelSerializer):
    """Lightweight representation for Home/catalog grids."""

    merchant_id = serializers.IntegerField(source="merchant.id", read_only=True)
    merchant_name = serializers.CharField(source="merchant.name", read_only=True)
    category_id = serializers.IntegerField(
        source="category.id", read_only=True, default=None
    )
    # Cheapest active variant's price, for card display before the
    # user opens Product Details and picks a specific variant.
    starting_price = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "image_url",
            "merchant_id",
            "merchant_name",
            "category_id",
            "starting_price",
        ]

    def get_starting_price(self, obj):
        # Uses the view's prefetched variants (no per-product query).
        prices = [v.price for v in obj.variants.all() if v.is_active]
        return min(prices) if prices else None


class ProductDetailSerializer(serializers.ModelSerializer):
    """Full representation used by the Product Details screen."""

    merchant_id = serializers.IntegerField(source="merchant.id", read_only=True)
    merchant_name = serializers.CharField(source="merchant.name", read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "image_url",
            "merchant_id",
            "merchant_name",
            "variants",
        ]
