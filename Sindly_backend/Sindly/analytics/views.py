from datetime import timedelta
from decimal import Decimal, InvalidOperation

from admin_ops.permissions import IsPlatformAdmin
from delivery.models import DeliveryAssignment
from django.conf import settings
from django.contrib.auth import get_user_model
from sindly_backend.cache_utils import cached, plain
from django.db import transaction
from django.db.models import Avg, Count, DurationField, ExpressionWrapper, F, Q, Sum
from django.db.models.functions import ExtractHour, ExtractIsoWeekDay, TruncDate
from django.utils import timezone
from merchant_portal.permissions import IsMerchantStaff
from merchants.models import Merchant
from orders.models import Order, OrderItem
from rest_framework import status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Announcement, Coupon, Referral
from .serializers import (
    AdminCouponSerializer,
    AnnouncementSerializer,
    MerchantCouponSerializer,
)
from .services import CouponValidationError, get_or_create_referral_code, validate_coupon

User = get_user_model()
ZERO = Decimal("0.00")


class IsStoreStaff(IsMerchantStaff):
    """Querysets are already scoped to the staff member's store."""

    def has_object_permission(self, request, view, obj):
        return True


# ---------------------------------------------------------------- helpers


def _parse_period(request, allowed=("7d", "30d", "90d"), default="30d"):
    raw = request.query_params.get("period", default)
    if raw not in allowed:
        raise ValidationError(
            {"code": "INVALID_PERIOD", "message": f"period must be one of {', '.join(allowed)}."}
        )
    days = int(raw[:-1])
    today = timezone.localdate()
    start_date = today - timedelta(days=days - 1)
    return raw, days, start_date, today


def _date_range(start_date, end_date):
    d = start_date
    while d <= end_date:
        yield d
        d += timedelta(days=1)


def _valid_orders(qs=None):
    """Orders that count towards revenue: everything except cancelled."""
    qs = Order.objects.all() if qs is None else qs
    return qs.exclude(status__in=[Order.Status.CANCELLED, Order.Status.PAYMENT_PENDING])


def _money(v):
    return str((v or ZERO).quantize(Decimal("0.01")))


def _merchant_id(request):
    return request.user.merchant_staff.merchant_id


# ------------------------------------------------------ merchant analytics


class MerchantSalesTrendView(APIView):
    """GET /api/v1/merchant/analytics/sales-trend/?period=7d|30d|90d"""

    permission_classes = [IsMerchantStaff]

    def get(self, request):
        period, _, start, end = _parse_period(request)
        rows = (
            _valid_orders(Order.objects.filter(merchant_id=_merchant_id(request)))
            .filter(created_at__date__gte=start, created_at__date__lte=end)
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(revenue=Sum("total_amount"), order_count=Count("id"))
        )
        by_day = {r["day"]: r for r in rows}
        series = []
        for d in _date_range(start, end):
            r = by_day.get(d)
            series.append(
                {
                    "date": d.isoformat(),
                    "revenue": _money(r["revenue"] if r else ZERO),
                    "order_count": r["order_count"] if r else 0,
                }
            )
        return Response(
            {
                "period": period,
                "total_revenue": _money(sum((Decimal(p["revenue"]) for p in series), ZERO)),
                "total_orders": sum(p["order_count"] for p in series),
                "series": series,
            }
        )


class MerchantTopProductsView(APIView):
    """GET /api/v1/merchant/analytics/top-products/?period=7d|30d&sort=quantity|revenue"""

    permission_classes = [IsMerchantStaff]

    def get(self, request):
        period, _, start, end = _parse_period(request, allowed=("7d", "30d"), default="7d")
        sort = request.query_params.get("sort", "quantity")
        if sort not in ("quantity", "revenue"):
            raise ValidationError(
                {"code": "INVALID_SORT", "message": "sort must be quantity or revenue."}
            )
        qs = (
            OrderItem.objects.filter(
                order__merchant_id=_merchant_id(request),
                order__created_at__date__gte=start,
                order__created_at__date__lte=end,
            )
            .exclude(order__status__in=[Order.Status.CANCELLED, Order.Status.PAYMENT_PENDING])
            .values("product_name_snapshot")
            .annotate(quantity_sold=Sum("quantity"), revenue=Sum("line_total"))
            .order_by(f"-{'quantity_sold' if sort == 'quantity' else 'revenue'}", "product_name_snapshot")[:20]
        )
        return Response(
            {
                "period": period,
                "sort": sort,
                "products": [
                    {
                        "product_name": r["product_name_snapshot"],
                        "quantity_sold": r["quantity_sold"],
                        "revenue": _money(r["revenue"]),
                    }
                    for r in qs
                ],
            }
        )


class MerchantCustomerInsightsView(APIView):
    """GET /api/v1/merchant/analytics/customer-insights/"""

    permission_classes = [IsMerchantStaff]

    def get(self, request):
        orders = _valid_orders(Order.objects.filter(merchant_id=_merchant_id(request)))
        per_customer = list(
            orders.values("user_id").annotate(n=Count("id")).values_list("user_id", "n")
        )
        total_customers = len(per_customer)
        repeat = sum(1 for _, n in per_customer if n >= 2)
        totals = orders.aggregate(revenue=Sum("total_amount"), n=Count("id"))
        aov = (totals["revenue"] / totals["n"]) if totals["n"] else ZERO

        # New vs returning among customers who ordered in the last 30 days.
        since = timezone.now() - timedelta(days=30)
        recent_ids = set(
            orders.filter(created_at__gte=since).values_list("user_id", flat=True).distinct()
        )
        returning_ids = set(
            orders.filter(created_at__lt=since, user_id__in=recent_ids)
            .values_list("user_id", flat=True)
            .distinct()
        )
        returning = len(returning_ids)
        new = len(recent_ids) - returning
        return Response(
            {
                "total_customers": total_customers,
                "repeat_customers": repeat,
                "repeat_customer_percentage": round(repeat * 100 / total_customers, 1)
                if total_customers
                else 0.0,
                "average_order_value": _money(aov),
                "last_30_days": {"new_customers": new, "returning_customers": returning},
            }
        )


class MerchantPeakHoursView(APIView):
    """GET /api/v1/merchant/analytics/peak-hours/?period=30d — heatmap-ready."""

    permission_classes = [IsMerchantStaff]

    def get(self, request):
        period, _, start, end = _parse_period(request)
        rows = (
            _valid_orders(Order.objects.filter(merchant_id=_merchant_id(request)))
            .filter(created_at__date__gte=start, created_at__date__lte=end)
            .annotate(hour=ExtractHour("created_at"), dow=ExtractIsoWeekDay("created_at"))
            .values("hour", "dow")
            .annotate(order_count=Count("id"))
        )
        grid = {(r["dow"], r["hour"]): r["order_count"] for r in rows}
        by_hour = [
            {"hour": h, "order_count": sum(grid.get((d, h), 0) for d in range(1, 8))}
            for h in range(24)
        ]
        names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        by_day = [
            {
                "day_of_week": d,
                "day": names[d - 1],
                "order_count": sum(grid.get((d, h), 0) for h in range(24)),
            }
            for d in range(1, 8)
        ]
        heatmap = [
            {"day_of_week": d, "day": names[d - 1], "hour": h, "order_count": grid.get((d, h), 0)}
            for d in range(1, 8)
            for h in range(24)
        ]
        return Response(
            {"period": period, "by_hour": by_hour, "by_day_of_week": by_day, "heatmap": heatmap}
        )


# -------------------------------------------------------- admin analytics


class AdminPlatformTrendView(APIView):
    """GET /api/v1/admin/analytics/platform-trend/?period=7d|30d|90d"""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        period, _, start, end = _parse_period(request)
        rows = (
            _valid_orders()
            .filter(created_at__date__gte=start, created_at__date__lte=end)
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(
                gmv=Sum("total_amount"),
                order_count=Count("id"),
                active_users=Count("user_id", distinct=True),
            )
        )
        by_day = {r["day"]: r for r in rows}
        series = []
        for d in _date_range(start, end):
            r = by_day.get(d)
            series.append(
                {
                    "date": d.isoformat(),
                    "gmv": _money(r["gmv"] if r else ZERO),
                    "order_count": r["order_count"] if r else 0,
                    "active_users": r["active_users"] if r else 0,
                }
            )
        unique_users = (
            _valid_orders()
            .filter(created_at__date__gte=start, created_at__date__lte=end)
            .values("user_id")
            .distinct()
            .count()
        )
        return Response(
            {
                "period": period,
                "total_gmv": _money(sum((Decimal(p["gmv"]) for p in series), ZERO)),
                "total_orders": sum(p["order_count"] for p in series),
                "unique_active_users": unique_users,
                "series": series,
            }
        )


class AdminMerchantLeaderboardView(APIView):
    """GET /api/v1/admin/analytics/merchant-leaderboard/?period=7d|30d&sort=revenue|orders"""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        period, _, start, end = _parse_period(request, allowed=("7d", "30d"), default="7d")
        sort = request.query_params.get("sort", "revenue")
        if sort not in ("revenue", "orders"):
            raise ValidationError(
                {"code": "INVALID_SORT", "message": "sort must be revenue or orders."}
            )
        qs = (
            _valid_orders()
            .filter(created_at__date__gte=start, created_at__date__lte=end)
            .values("merchant_id", "merchant_name_snapshot")
            .annotate(revenue=Sum("total_amount"), order_count=Count("id"))
        )
        order_field = "-revenue" if sort == "revenue" else "-order_count"
        qs = qs.order_by(order_field, "merchant_name_snapshot")[:20]
        return Response(
            {
                "period": period,
                "sort": sort,
                "merchants": [
                    {
                        "rank": i + 1,
                        "merchant_id": r["merchant_id"],
                        "merchant_name": r["merchant_name_snapshot"],
                        "revenue": _money(r["revenue"]),
                        "order_count": r["order_count"],
                    }
                    for i, r in enumerate(qs)
                ],
            }
        )


class AdminRiderPerformanceView(APIView):
    """GET /api/v1/admin/analytics/rider-performance/?period=7d|30d"""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        period, _, start, end = _parse_period(request, allowed=("7d", "30d"), default="7d")
        duration = ExpressionWrapper(
            F("delivered_at") - F("picked_up_at"), output_field=DurationField()
        )
        qs = (
            DeliveryAssignment.objects.filter(
                status=DeliveryAssignment.Status.DELIVERED,
                delivered_at__date__gte=start,
                delivered_at__date__lte=end,
                picked_up_at__isnull=False,
            )
            .values("rider_id", "rider__user__first_name", "rider__user__last_name", "rider__phone_number")
            .annotate(deliveries=Count("id"), avg_delivery=Avg(duration))
            .order_by("-deliveries", "rider_id")
        )
        riders = []
        for r in qs:
            avg = r["avg_delivery"]
            name = f'{r["rider__user__first_name"]} {r["rider__user__last_name"]}'.strip()
            riders.append(
                {
                    "rider_id": r["rider_id"],
                    "rider_name": name or r["rider__phone_number"],
                    "phone_number": r["rider__phone_number"],
                    "delivery_count": r["deliveries"],
                    "avg_delivery_minutes": round(avg.total_seconds() / 60, 1) if avg else None,
                }
            )
        return Response({"period": period, "riders": riders})


class AdminRetentionView(APIView):
    """GET /api/v1/admin/analytics/retention/ — 30-day signup cohort."""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        since = timezone.now() - timedelta(days=30)
        cohort = User.objects.filter(
            customer_profile__isnull=False, date_joined__gte=since
        ).annotate(
            n_orders=Count("orders", filter=~Q(orders__status__in=[Order.Status.CANCELLED, Order.Status.PAYMENT_PENDING]))
        )
        counts = list(cohort.values_list("n_orders", flat=True))
        signups = len(counts)
        first = sum(1 for n in counts if n >= 1)
        second = sum(1 for n in counts if n >= 2)
        return Response(
            {
                "cohort_days": 30,
                "signups": signups,
                "placed_first_order": first,
                "placed_second_order": second,
                "first_order_rate": round(first * 100 / signups, 1) if signups else 0.0,
                "second_order_rate": round(second * 100 / signups, 1) if signups else 0.0,
            }
        )


# ---------------------------------------------------------------- coupons


class AdminCouponViewSet(viewsets.ModelViewSet):
    """/api/v1/admin/coupons/ — platform-wide coupons. DELETE deactivates."""

    permission_classes = [IsPlatformAdmin]
    serializer_class = AdminCouponSerializer
    pagination_class = None

    def get_queryset(self):
        return Coupon.objects.filter(
            applicable_merchant__isnull=True, assigned_user__isnull=True
        ).annotate(usage_total=Count("usages"))

    def perform_create(self, serializer):
        serializer.save(applicable_merchant=None)

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])


class MerchantCouponViewSet(viewsets.ModelViewSet):
    """/api/v1/merchant/coupons/ — coupons scoped to the staff member's store."""

    permission_classes = [IsStoreStaff]
    serializer_class = MerchantCouponSerializer
    pagination_class = None

    def get_queryset(self):
        return Coupon.objects.filter(
            applicable_merchant_id=_merchant_id(self.request)
        ).annotate(usage_total=Count("usages"))

    def perform_create(self, serializer):
        serializer.save(applicable_merchant_id=_merchant_id(self.request))

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])


class CouponValidateView(APIView):
    """GET /api/v1/coupons/validate/?code=&cart_total=&merchant_id="""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "coupon_validate"

    def get(self, request):
        try:
            cart_total = Decimal(str(request.query_params.get("cart_total", "")))
            if cart_total < 0:
                raise InvalidOperation
        except InvalidOperation:
            return Response(
                {"code": "INVALID_CART_TOTAL", "message": "cart_total must be a valid number."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        raw_merchant = request.query_params.get("merchant_id")
        try:
            merchant_id = int(raw_merchant) if raw_merchant else None
        except ValueError:
            return Response(
                {"code": "INVALID_MERCHANT", "message": "merchant_id must be an integer."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            coupon, discount = validate_coupon(
                request.query_params.get("code", ""), cart_total, merchant_id, user=request.user
            )
        except CouponValidationError as exc:
            return Response(
                {"code": exc.code, "message": exc.message}, status=status.HTTP_400_BAD_REQUEST
            )
        return Response(
            {
                "valid": True,
                "code": coupon.code,
                "discount_type": coupon.discount_type,
                "discount_amount": str(discount),
                "cart_total": str(cart_total),
                "final_total": str(cart_total - discount),
            }
        )


# --------------------------------------------------------------- referrals


def _referral_link(code):
    base = getattr(settings, "REFERRAL_LINK_BASE", "https://sindly.app/invite")
    return f"{base.rstrip('/')}/{code}"


class ReferralMyCodeView(APIView):
    """GET /api/v1/referrals/my-code/"""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        ref = get_or_create_referral_code(request.user)
        sent = Referral.objects.filter(referrer=request.user)
        return Response(
            {
                "code": ref.code,
                "link": _referral_link(ref.code),
                "share_message": (
                    f"Order groceries on Sindly! Use my code {ref.code} and we both get a "
                    f"reward after your first order. {_referral_link(ref.code)}"
                ),
                "total_referrals": sent.count(),
                "completed_referrals": sent.filter(status=Referral.Status.COMPLETED).count(),
            }
        )


class ReferralApplyView(APIView):
    """POST /api/v1/referrals/apply/ {code} — only for users with no orders yet."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        from .models import ReferralCode

        code = str(request.data.get("code", "")).strip().upper()
        if not code:
            return self._err("INVALID_REFERRAL_CODE", "Please enter a referral code.")
        with transaction.atomic():
            ref = ReferralCode.objects.select_related("user").filter(code=code).first()
            if ref is None:
                return self._err("INVALID_REFERRAL_CODE", "This referral code does not exist.")
            if ref.user_id == request.user.id:
                return self._err("SELF_REFERRAL", "You cannot use your own referral code.")
            if Referral.objects.filter(referred_user=request.user).exists():
                return self._err(
                    "REFERRAL_ALREADY_APPLIED", "A referral code was already applied to your account."
                )
            if Order.objects.filter(user=request.user).exists():
                return self._err(
                    "REFERRAL_NOT_ELIGIBLE",
                    "Referral codes can only be applied before your first order.",
                )
            referral = Referral.objects.create(
                referrer=ref.user, referred_user=request.user, code_used=code
            )
        return Response(
            {
                "status": referral.status,
                "message": "Referral applied! You'll both get a reward after your first order is delivered.",
            },
            status=status.HTTP_201_CREATED,
        )

    @staticmethod
    def _err(code, message):
        return Response({"code": code, "message": message}, status=status.HTTP_400_BAD_REQUEST)


# ----------------------------------------------------------- announcements


class ActiveAnnouncementsView(APIView):
    """GET /api/v1/announcements/active/?zone_id= — zone-filtered banners."""

    permission_classes = []  # public: banners are shown before login too

    def get(self, request):
        zone_id = request.query_params.get("zone_id")
        if zone_id is None and request.user.is_authenticated:
            addr = request.user.addresses.exclude(zone__isnull=True).first()
            zone_id = addr.zone_id if addr else None
        zone_q = Q(target_audience=Announcement.Audience.ALL)
        if zone_id:
            try:
                zone_id = int(zone_id)
            except ValueError:
                raise ValidationError({"code": "INVALID_ZONE", "message": "zone_id must be an integer."})
            zone_q |= Q(target_audience=Announcement.Audience.SPECIFIC_ZONE, zone_id=zone_id)

        def compute():
            now = timezone.now()
            qs = Announcement.objects.filter(is_active=True, valid_from__lte=now).filter(
                Q(valid_until__isnull=True) | Q(valid_until__gte=now)
            )
            return plain(AnnouncementSerializer(qs.filter(zone_q).select_related("zone"), many=True).data)

        data = cached(
            "announcements", f"zone:{zone_id or 'all'}", settings.CACHE_TTL_ANNOUNCEMENTS, compute
        )
        return Response(data)


class AdminAnnouncementViewSet(viewsets.ModelViewSet):
    """/api/v1/admin/announcements/ — full CRUD."""

    permission_classes = [IsPlatformAdmin]
    serializer_class = AnnouncementSerializer
    pagination_class = None
    queryset = Announcement.objects.select_related("zone")
