import secrets
import string

from accounts.models import TimeStampedModel
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone
from merchants.models import Merchant, ServiceZone
from orders.models import Order


def _generate_referral_code(length: int = 8) -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "SND" + "".join(secrets.choice(alphabet) for _ in range(length - 3))


class Coupon(TimeStampedModel):
    """Promotional discount coupon (platform-wide or merchant-specific)."""

    class DiscountType(models.TextChoices):
        PERCENTAGE = "percentage", "Percentage"
        FLAT = "flat", "Flat amount"

    code = models.CharField(max_length=32, unique=True, db_index=True)
    discount_type = models.CharField(
        max_length=16, choices=DiscountType.choices, default=DiscountType.FLAT
    )
    discount_value = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(0)]
    )
    min_order_value = models.DecimalField(
        max_digits=10, decimal_places=2, default="0.00"
    )
    max_discount_cap = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    valid_from = models.DateTimeField(default=timezone.now)
    valid_until = models.DateTimeField(null=True, blank=True)
    usage_limit_per_user = models.PositiveIntegerField(default=1)
    total_usage_limit = models.PositiveIntegerField(null=True, blank=True)
    applicable_merchant = models.ForeignKey(
        Merchant,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="coupons",
    )
    # Personal coupons (e.g. referral rewards) are redeemable only by this user.
    assigned_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="personal_coupons",
    )
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Coupon<{self.code}>"


class CouponUsage(models.Model):
    """Tracks each coupon redemption for per-user and total limit enforcement."""

    coupon = models.ForeignKey(Coupon, on_delete=models.CASCADE, related_name="usages")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="coupon_usages",
    )
    order = models.ForeignKey(
        Order, on_delete=models.SET_NULL, null=True, blank=True, related_name="coupon_usages"
    )
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default="0.00")
    used_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-used_at"]
        indexes = [models.Index(fields=["coupon", "user"])]

    def __str__(self):
        return f"{self.coupon.code} used by {self.user_id}"


class ReferralCode(TimeStampedModel):
    """Unique referral code assigned to each customer."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="referral_code_obj",
    )
    code = models.CharField(max_length=16, unique=True, default=_generate_referral_code)

    def __str__(self):
        return f"{self.user_id}:{self.code}"


class Referral(TimeStampedModel):
    """Tracks a referral from referrer to referred user."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"

    referrer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="referrals_sent",
    )
    referred_user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="referral_received",
    )
    code_used = models.CharField(max_length=16)
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.PENDING
    )
    reward_credited = models.BooleanField(default=False)

    def __str__(self):
        return f"Referral<{self.referrer_id} -> {self.referred_user_id} ({self.status})>"


class Announcement(TimeStampedModel):
    """Promotional banner or announcement shown in the customer app."""

    class Audience(models.TextChoices):
        ALL = "all", "All zones"
        SPECIFIC_ZONE = "specific_zone", "Specific zone"

    title = models.CharField(max_length=140)
    message = models.TextField()
    image_url = models.URLField(blank=True)
    target_audience = models.CharField(
        max_length=20, choices=Audience.choices, default=Audience.ALL
    )
    zone = models.ForeignKey(
        ServiceZone,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="announcements",
    )
    valid_from = models.DateTimeField(default=timezone.now)
    valid_until = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title
