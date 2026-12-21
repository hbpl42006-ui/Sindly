import secrets
import string
from datetime import timedelta
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.utils import timezone

from .models import Coupon, CouponUsage, Referral, ReferralCode

REFERRAL_REWARD_AMOUNT = Decimal("50.00")


class CouponValidationError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def validate_coupon(code, cart_total: Decimal, merchant_id, user=None, lock=False):
    """
    Validates a coupon against activity, validity window, ownership, merchant
    scope, min order value and usage limits. Returns (coupon, discount_amount).

    With lock=True the coupon row is locked (SELECT ... FOR UPDATE); callers
    must be inside transaction.atomic() so usage counts cannot be raced.
    """
    normalized = str(code or "").strip().upper()
    if not normalized:
        raise CouponValidationError("INVALID_COUPON", "Please enter a coupon code.")

    qs = Coupon.objects.all()
    if lock:
        qs = qs.select_for_update()
    coupon = qs.filter(code__iexact=normalized).first()
    if coupon is None or not coupon.is_active:
        raise CouponValidationError("COUPON_NOT_FOUND", "Coupon is invalid or inactive.")

    if coupon.assigned_user_id is not None and (
        user is None or coupon.assigned_user_id != user.id
    ):
        raise CouponValidationError("COUPON_NOT_FOUND", "Coupon is invalid or inactive.")

    now = timezone.now()
    if coupon.valid_from and now < coupon.valid_from:
        raise CouponValidationError("COUPON_NOT_STARTED", "This coupon is not active yet.")
    if coupon.valid_until and now > coupon.valid_until:
        raise CouponValidationError("COUPON_EXPIRED", "This coupon has expired.")

    if coupon.applicable_merchant_id is not None:
        if merchant_id is None or int(coupon.applicable_merchant_id) != int(merchant_id):
            raise CouponValidationError(
                "COUPON_MERCHANT_MISMATCH",
                "This coupon is not valid for the selected store.",
            )

    if cart_total < coupon.min_order_value:
        raise CouponValidationError(
            "MIN_ORDER_NOT_MET",
            f"Minimum order value of Rs. {coupon.min_order_value} required for this coupon.",
        )

    if coupon.total_usage_limit is not None:
        if CouponUsage.objects.filter(coupon=coupon).count() >= coupon.total_usage_limit:
            raise CouponValidationError(
                "COUPON_EXHAUSTED", "This coupon usage limit has been reached."
            )

    if user is not None and user.is_authenticated:
        user_used = CouponUsage.objects.filter(coupon=coupon, user=user).count()
        if user_used >= coupon.usage_limit_per_user:
            raise CouponValidationError(
                "COUPON_USER_LIMIT_REACHED",
                "You have already used this coupon the maximum number of times.",
            )

    if coupon.discount_type == Coupon.DiscountType.PERCENTAGE:
        discount = (cart_total * coupon.discount_value) / Decimal("100")
        if coupon.max_discount_cap is not None:
            discount = min(discount, coupon.max_discount_cap)
    else:
        discount = coupon.discount_value

    discount = min(discount, cart_total).quantize(Decimal("0.01"))
    return coupon, discount


def get_or_create_referral_code(user) -> ReferralCode:
    existing = ReferralCode.objects.filter(user=user).first()
    if existing:
        return existing
    for _ in range(10):
        try:
            with transaction.atomic():
                return ReferralCode.objects.create(user=user)
        except IntegrityError:
            # Either a code collision (retry) or a concurrent create for this user.
            existing = ReferralCode.objects.filter(user=user).first()
            if existing:
                return existing
    raise RuntimeError("Could not allocate a unique referral code.")


def _create_reward_coupon(prefix: str, user, amount: Decimal = REFERRAL_REWARD_AMOUNT) -> Coupon:
    alphabet = string.ascii_uppercase + string.digits
    for _ in range(10):
        code = prefix + "".join(secrets.choice(alphabet) for _ in range(6))
        if not Coupon.objects.filter(code=code).exists():
            break
    return Coupon.objects.create(
        code=code,
        discount_type=Coupon.DiscountType.FLAT,
        discount_value=amount,
        min_order_value=Decimal("100.00"),
        valid_until=timezone.now() + timedelta(days=30),
        usage_limit_per_user=1,
        total_usage_limit=1,
        assigned_user=user,
        is_active=True,
    )


def complete_referral_if_pending(user):
    """
    Marks a pending referral completed when the referred user's first order
    is delivered, and issues a personal flat reward coupon to both users.
    Idempotent: a referral can only ever be rewarded once.
    """
    with transaction.atomic():
        referral = (
            Referral.objects.select_for_update()
            .select_related("referrer")
            .filter(referred_user=user, status=Referral.Status.PENDING)
            .first()
        )
        if referral is None or referral.reward_credited:
            return None

        referral.status = Referral.Status.COMPLETED
        referral.reward_credited = True
        referral.save(update_fields=["status", "reward_credited", "updated_at"])

        _create_reward_coupon("REF", referral.referrer)
        _create_reward_coupon("WEL", user)
    return referral
