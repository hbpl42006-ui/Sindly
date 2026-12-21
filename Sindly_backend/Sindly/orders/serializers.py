from rest_framework import serializers

from .models import Order, OrderItem, OrderStatusHistory, Payment


class CheckoutSerializer(serializers.Serializer):
    address_id = serializers.IntegerField(required=True)
    payment_method = serializers.ChoiceField(
        choices=Order.PaymentMethod.choices, default=Order.PaymentMethod.COD
    )
    notes = serializers.CharField(required=False, allow_blank=True, max_length=500, default="")
    coupon_code = serializers.CharField(
        required=False, allow_blank=True, max_length=32, default=""
    )


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "id",
            "variant",
            "product_name_snapshot",
            "variant_name_snapshot",
            "sku_snapshot",
            "unit_price_snapshot",
            "quantity",
            "line_total",
        ]


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = ["id", "status", "note", "changed_at"]


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = [
            "id",
            "amount",
            "method",
            "gateway",
            "gateway_order_id",
            "gateway_transaction_id",
            "status",
            "created_at",
        ]


class OrderListSerializer(serializers.ModelSerializer):
    item_count = serializers.SerializerMethodField()
    total_quantity = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "merchant_name_snapshot",
            "status",
            "payment_method",
            "payment_status",
            "total_amount",
            "item_count",
            "total_quantity",
            "created_at",
        ]

    def get_item_count(self, obj) -> int:
        return obj.items.count()

    def get_total_quantity(self, obj) -> int:
        return sum(i.quantity for i in obj.items.all())


class OrderDetailSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    total_quantity = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "merchant",
            "merchant_name_snapshot",
            "status",
            "payment_method",
            "payment_status",
            "subtotal",
            "delivery_fee",
            "discount_amount",
            "coupon_code",
            "total_amount",
            "address_label_snapshot",
            "address_line_snapshot",
            "landmark_snapshot",
            "city_snapshot",
            "pincode_snapshot",
            "zone_name_snapshot",
            "latitude_snapshot",
            "longitude_snapshot",
            "notes",
            "total_quantity",
            "items",
            "status_history",
            "payments",
            "created_at",
            "updated_at",
        ]

    def get_total_quantity(self, obj) -> int:
        return sum(i.quantity for i in obj.items.all())
