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
    store_latitude = serializers.SerializerMethodField()
    store_longitude = serializers.SerializerMethodField()
    rider_location = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "merchant",
            "merchant_name_snapshot",
            "store_latitude",
            "store_longitude",
            "rider_location",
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

    def _store_point(self, obj):
        m = obj.merchant
        if m is not None and m.latitude is not None and m.longitude is not None:
            return m.latitude, m.longitude
        z = getattr(m, "zone", None) if m is not None else None
        if z is not None and z.center_latitude is not None and z.center_longitude is not None:
            return z.center_latitude, z.center_longitude
        return None

    def get_store_latitude(self, obj):
        p = self._store_point(obj)
        return float(p[0]) if p else None

    def get_store_longitude(self, obj):
        p = self._store_point(obj)
        return float(p[1]) if p else None

    def get_rider_location(self, obj):
        """Last known rider position, only while the order is out for delivery."""
        from delivery.models import DeliveryAssignment

        if obj.status != Order.Status.OUT_FOR_DELIVERY:
            return None
        a = (
            DeliveryAssignment.objects.filter(
                order=obj,
                status__in=[
                    DeliveryAssignment.Status.ACCEPTED,
                    DeliveryAssignment.Status.PICKED_UP,
                ],
            )
            .select_related("rider")
            .first()
        )
        if a is None or a.rider.last_latitude is None or a.rider.last_longitude is None:
            return None
        return {
            "lat": float(a.rider.last_latitude),
            "lng": float(a.rider.last_longitude),
            "updated_at": a.rider.last_location_at,
        }
