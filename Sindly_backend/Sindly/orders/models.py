import uuid

from accounts.models import TimeStampedModel
from catalog.models import ProductVariant
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone
from merchants.models import Merchant


def _generate_order_number() -> str:
    stamp = timezone.now().strftime("%Y%m%d")
    suffix = uuid.uuid4().hex[:6].upper()
    return f"SND-{stamp}-{suffix}"


class OrderQuerySet(models.QuerySet):
    def visible_to_merchant(self):
        """Unpaid online orders (awaiting payment / payment failed) never reach the store."""
        return self.exclude(status="payment_pending").exclude(
            status="cancelled", payment_method="cashfree", payment_status="failed"
        )

    def revenue_eligible(self):
        """Orders that count towards revenue/analytics."""
        return self.exclude(status__in=["cancelled", "payment_pending"])


class Order(TimeStampedModel):
    """
    Immutable snapshot of a customer's order at checkout time.
    """

    class Status(models.TextChoices):
        PAYMENT_PENDING = "payment_pending", "Awaiting payment"
        PLACED = "placed", "Placed"
        CONFIRMED = "confirmed", "Confirmed"
        PREPARING = "preparing", "Preparing"
        READY = "ready", "Ready"
        OUT_FOR_DELIVERY = "out_for_delivery", "Out for delivery"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    class PaymentMethod(models.TextChoices):
        COD = "cod", "Cash on Delivery"
        ONLINE = "online", "Online Payment"  # legacy alias of cashfree
        CASHFREE = "cashfree", "Pay Online (Cashfree)"

    class PaymentStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        REFUNDED = "refunded", "Refunded"

    order_number = models.CharField(
        max_length=32, unique=True, default=_generate_order_number, editable=False
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="orders",
    )
    merchant = models.ForeignKey(
        Merchant,
        on_delete=models.PROTECT,
        related_name="orders",
    )
    merchant_name_snapshot = models.CharField(max_length=180)
    status = models.CharField(
        max_length=24, choices=Status.choices, default=Status.PLACED, db_index=True
    )
    payment_method = models.CharField(
        max_length=16, choices=PaymentMethod.choices, default=PaymentMethod.COD
    )
    payment_status = models.CharField(
        max_length=16, choices=PaymentStatus.choices, default=PaymentStatus.PENDING
    )
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    delivery_fee = models.DecimalField(max_digits=10, decimal_places=2, default="0.00")
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default="0.00")
    coupon_code = models.CharField(max_length=32, blank=True)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)

    # Immutable delivery address snapshot
    address_label_snapshot = models.CharField(max_length=16, default="home")
    address_line_snapshot = models.CharField(max_length=255)
    landmark_snapshot = models.CharField(max_length=255, blank=True)
    city_snapshot = models.CharField(max_length=120)
    pincode_snapshot = models.CharField(max_length=10)
    zone_name_snapshot = models.CharField(max_length=120, blank=True)
    latitude_snapshot = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    longitude_snapshot = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    notes = models.TextField(blank=True)

    objects = OrderQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            # analytics / dashboards filter by merchant|user + date range
            models.Index(fields=["merchant", "created_at"], name="order_merchant_created_idx"),
            models.Index(fields=["user", "created_at"], name="order_user_created_idx"),
            models.Index(fields=["created_at"], name="order_created_idx"),
        ]

    def __str__(self):
        return f"{self.order_number} ({self.status})"


class OrderItem(TimeStampedModel):
    """
    Immutable line-item snapshot captured during checkout.
    """

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
    )
    product_name_snapshot = models.CharField(max_length=200)
    variant_name_snapshot = models.CharField(max_length=120)
    sku_snapshot = models.CharField(max_length=80, blank=True)
    unit_price_snapshot = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    line_total = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.quantity} x {self.product_name_snapshot} ({self.variant_name_snapshot})"


class OrderStatusHistory(models.Model):
    """Tracks every status transition of an order with timestamp."""

    order = models.ForeignKey(
        Order, on_delete=models.CASCADE, related_name="status_history"
    )
    status = models.CharField(max_length=24, choices=Order.Status.choices)
    note = models.CharField(max_length=255, blank=True)
    changed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["changed_at", "id"]
        verbose_name_plural = "order status histories"

    def __str__(self):
        return f"{self.order.order_number}: {self.status}"


class Payment(TimeStampedModel):
    """
    Pluggable payment record supporting COD now and future online
    gateways (Razorpay / Stripe) without schema changes.
    """

    class Gateway(models.TextChoices):
        COD = "cod", "Cash on Delivery"
        RAZORPAY = "razorpay", "Razorpay"
        STRIPE = "stripe", "Stripe"
        CASHFREE = "cashfree", "Cashfree"

    order = models.ForeignKey(
        Order, on_delete=models.CASCADE, related_name="payments"
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    method = models.CharField(
        max_length=16, choices=Order.PaymentMethod.choices, default=Order.PaymentMethod.COD
    )
    gateway = models.CharField(
        max_length=16, choices=Gateway.choices, default=Gateway.COD
    )
    gateway_order_id = models.CharField(max_length=120, blank=True)
    gateway_transaction_id = models.CharField(max_length=120, blank=True)
    # Cashfree Payment Session ID: handed to the app to open the checkout UI.
    gateway_payment_session_id = models.CharField(max_length=255, blank=True)
    gateway_status = models.CharField(max_length=32, blank=True)  # raw gateway status string
    status = models.CharField(
        max_length=16, choices=Order.PaymentStatus.choices, default=Order.PaymentStatus.PENDING
    )
    raw_response = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Payment<{self.order.order_number} {self.method} {self.status}>"
