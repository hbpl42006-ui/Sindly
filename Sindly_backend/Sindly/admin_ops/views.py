from datetime import timedelta
from decimal import Decimal

from accounts.models import CustomerProfile
from catalog.models import Category, Product
from delivery.models import DeliveryAssignment, Rider
from django.contrib.auth import authenticate, get_user_model
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from django.utils.text import slugify
from merchant_portal.models import MerchantStaff
from merchants.models import Merchant, ServiceZone
from orders.models import Order, OrderStatusHistory
from rest_framework import status, viewsets
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import AdminActionLog
from .permissions import IsPlatformAdmin
from .serializers import (
    AdminCategorySerializer,
    AdminLoginSerializer,
    AdminMerchantCreateSerializer,
    AdminMerchantListSerializer,
    AdminMerchantProductSerializer,
    AdminMerchantOnboardSerializer,
    AdminMerchantStaffCreateSerializer,
    AdminMerchantStaffSerializer,
    AdminMerchantStatusSerializer,
    AdminOrderCancelSerializer,
    AdminOrderDetailSerializer,
    AdminOrderListSerializer,
    AdminRiderCreateSerializer,
    AdminRiderSerializer,
    AdminRiderVerifySerializer,
    AdminZoneSerializer,
)

User = get_user_model()


class AdminLoginView(APIView):
    """POST /api/v1/admin/login/ — email+password JWT login for PlatformAdmin."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = AdminLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["email"].strip()
        password = serializer.validated_data["password"]

        user = User.objects.filter(email__iexact=identifier).first()
        username = user.username if user else identifier
        authed = authenticate(request=request, username=username, password=password)
        if authed is None:
            return Response(
                {"code": "INVALID_CREDENTIALS", "message": "Invalid email or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        profile = getattr(authed, "platform_admin", None)
        if profile is None or not profile.is_platform_admin or not profile.is_active:
            return Response(
                {
                    "code": "NOT_PLATFORM_ADMIN",
                    "message": "This account does not have platform admin access.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        refresh = RefreshToken.for_user(authed)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "admin": {
                    "id": authed.id,
                    "email": authed.email,
                    "username": authed.username,
                    "name": f"{authed.first_name} {authed.last_name}".strip()
                    or authed.username,
                },
            },
            status=status.HTTP_200_OK,
        )


class AdminDashboardView(APIView):
    """GET /api/v1/admin/dashboard/ — platform-wide aggregates."""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        today = timezone.localdate()
        seven_days_ago = timezone.now() - timedelta(days=7)

        orders_qs = Order.objects.all()
        today_orders = orders_qs.filter(created_at__date=today)
        total_orders_today = today_orders.count()
        total_revenue_today = (
            today_orders.exclude(status__in=[Order.Status.CANCELLED, Order.Status.PAYMENT_PENDING]).aggregate(
                total=Sum("total_amount")
            )["total"]
            or Decimal("0.00")
        )
        total_active_merchants = Merchant.objects.filter(
            status=Merchant.Status.ACTIVE
        ).count()
        total_active_riders = Rider.objects.filter(
            verification_status=Rider.VerificationStatus.APPROVED, is_online=True
        ).count()
        total_registered_customers = CustomerProfile.objects.count()
        pending_orders_count = orders_qs.filter(
            status__in=[
                Order.Status.PLACED,
                Order.Status.CONFIRMED,
                Order.Status.PREPARING,
                Order.Status.READY,
            ]
        ).count()

        top_merchants = (
            Merchant.objects.annotate(
                revenue_7d=Sum(
                    "orders__total_amount",
                    filter=Q(orders__created_at__gte=seven_days_ago)
                    & ~Q(orders__status__in=[Order.Status.CANCELLED, Order.Status.PAYMENT_PENDING]),
                ),
                orders_7d=Count(
                    "orders",
                    filter=Q(orders__created_at__gte=seven_days_ago)
                    & ~Q(orders__status__in=[Order.Status.CANCELLED, Order.Status.PAYMENT_PENDING]),
                ),
            )
            .order_by("-revenue_7d", "-orders_7d")[:5]
        )

        return Response(
            {
                "total_orders_today": total_orders_today,
                "total_revenue_today": f"{total_revenue_today:.2f}",
                "total_active_merchants": total_active_merchants,
                "total_active_riders": total_active_riders,
                "total_registered_customers": total_registered_customers,
                "pending_orders_count": pending_orders_count,
                "top_merchants": [
                    {
                        "id": m.id,
                        "name": m.name,
                        "status": m.status,
                        "orders_7d": m.orders_7d or 0,
                        "revenue_7d": f"{(m.revenue_7d or Decimal('0.00')):.2f}",
                    }
                    for m in top_merchants
                ],
            }
        )


class AdminMerchantListView(APIView):
    """GET /api/v1/admin/merchants/?city=...&zone=...&status=...&search=..."""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        qs = (
            Merchant.objects.select_related("zone")
            .annotate(
                total_orders=Count("orders", distinct=True),
                total_revenue=Sum(
                    "orders__total_amount",
                    filter=~Q(orders__status__in=[Order.Status.CANCELLED, Order.Status.PAYMENT_PENDING]),
                ),
            )
            .order_by("name")
        )
        city = request.query_params.get("city")
        zone_id = request.query_params.get("zone")
        status_filter = request.query_params.get("status")
        search = request.query_params.get("search")

        if city:
            qs = qs.filter(zone__city__icontains=city.strip())
        if zone_id:
            qs = qs.filter(zone_id=zone_id)
        if status_filter:
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(name__icontains=search.strip())

        return Response(AdminMerchantListSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AdminMerchantCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        name = serializer.validated_data["name"].strip()
        base_slug = slugify(name) or "merchant"
        slug = base_slug
        idx = 1
        while Merchant.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{idx}"
            idx += 1

        with transaction.atomic():
            merchant = Merchant.objects.create(
                name=name,
                slug=slug,
                description=serializer.validated_data.get("description", "").strip(),
                address_line=serializer.validated_data.get("address_line", "").strip(),
                zone=serializer.validated_data.get("zone"),
                status=serializer.validated_data.get("status", Merchant.Status.ACTIVE),
            )
            AdminActionLog.objects.create(
                admin=request.user,
                action_type="merchant_created",
                target_type="merchant",
                target_id=merchant.id,
                reason="Created from admin panel.",
                metadata={"name": merchant.name},
            )

        return Response(
            AdminMerchantListSerializer(merchant).data,
            status=status.HTTP_201_CREATED,
        )


class AdminMerchantOnboardView(APIView):
    """
    POST /api/v1/admin/merchants/create/

    Merchant onboarding in one atomic call: creates the Merchant and its first
    owner MerchantStaff login. The password is generated server-side, stored
    only as a Django password hash, and returned ONCE in this response.
    """

    permission_classes = [IsPlatformAdmin]

    def post(self, request):
        serializer = AdminMerchantOnboardSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        name = d["name"].strip()
        base_slug = slugify(name) or "merchant"
        slug, idx = base_slug, 1
        while Merchant.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{idx}"
            idx += 1
        password = _generate_password()
        parts = d["owner_name"].strip().split(" ", 1)

        with transaction.atomic():
            merchant = Merchant.objects.create(
                name=name,
                slug=slug,
                description=d["description"].strip(),
                address_line=d["address_line"].strip(),
                zone=d["zone"],
                status=Merchant.Status.ACTIVE,
            )
            user = User.objects.create(
                username=d["owner_email"],
                email=d["owner_email"],
                first_name=parts[0],
                last_name=parts[1] if len(parts) > 1 else "",
            )
            user.set_password(password)  # stored hashed only
            user.save(update_fields=["password"])
            staff = MerchantStaff.objects.create(
                user=user, merchant=merchant, role=MerchantStaff.Role.OWNER, is_active=True
            )
            AdminActionLog.objects.create(
                admin=request.user,
                action_type="merchant_onboarded",
                target_type="merchant",
                target_id=merchant.id,
                reason="Onboarded from admin panel.",
                metadata={"name": merchant.name, "owner_email": d["owner_email"]},
            )

        return Response(
            {
                "merchant": AdminMerchantListSerializer(merchant).data,
                "owner": AdminMerchantStaffSerializer(staff).data,
                "generated_password": password,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminMerchantDetailView(APIView):
    """GET /api/v1/admin/merchants/{id}/"""

    permission_classes = [IsPlatformAdmin]

    def get(self, request, merchant_id):
        merchant = (
            Merchant.objects.select_related("zone")
            .annotate(
                total_orders=Count("orders", distinct=True),
                total_revenue=Sum(
                    "orders__total_amount",
                    filter=~Q(orders__status__in=[Order.Status.CANCELLED, Order.Status.PAYMENT_PENDING]),
                ),
            )
            .filter(pk=merchant_id)
            .first()
        )
        if merchant is None:
            raise NotFound({"code": "MERCHANT_NOT_FOUND", "message": "Merchant not found."})

        staff = MerchantStaff.objects.select_related("user").filter(merchant=merchant)
        products = (
            Product.objects.select_related("category")
            .prefetch_related("variants")
            .filter(merchant=merchant)
        )
        recent_orders = (
            Order.objects.filter(merchant=merchant)
            .select_related("user__customer_profile")
            .prefetch_related("items")
            .order_by("-created_at")[:10]
        )

        data = AdminMerchantListSerializer(merchant).data
        data["staff"] = AdminMerchantStaffSerializer(staff, many=True).data
        data["products"] = AdminMerchantProductSerializer(products, many=True).data
        data["recent_orders"] = AdminOrderListSerializer(recent_orders, many=True).data
        return Response(data)


def _generate_password() -> str:
    import secrets

    return secrets.token_urlsafe(12)


class AdminMerchantStaffCreateView(APIView):
    """
    POST /api/v1/admin/merchants/{id}/staff/
    Creates a merchant login (email + password). If no password is supplied a
    strong random one is generated and returned ONCE in the response.
    """

    permission_classes = [IsPlatformAdmin]

    def post(self, request, merchant_id):
        merchant = Merchant.objects.filter(pk=merchant_id).first()
        if merchant is None:
            raise NotFound({"code": "MERCHANT_NOT_FOUND", "message": "Merchant not found."})
        serializer = AdminMerchantStaffCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        generated = not data["password"]
        password = data["password"] or _generate_password()
        parts = data["name"].strip().split(" ", 1)
        with transaction.atomic():
            user = User.objects.create(
                username=data["email"],
                email=data["email"],
                first_name=parts[0] if parts[0] else "",
                last_name=parts[1] if len(parts) > 1 else "",
            )
            user.set_password(password)
            user.save(update_fields=["password"])
            staff = MerchantStaff.objects.create(
                user=user, merchant=merchant, role=data["role"], is_active=True
            )
            AdminActionLog.objects.create(
                admin=request.user,
                action_type="merchant_staff_created",
                target_type="merchant",
                target_id=merchant.id,
                reason="",
                metadata={"email": data["email"], "role": data["role"]},
            )
        body = AdminMerchantStaffSerializer(staff).data
        if generated:
            body["generated_password"] = password
        return Response(body, status=status.HTTP_201_CREATED)


class AdminMerchantStaffResetPasswordView(APIView):
    """POST /api/v1/admin/merchants/{id}/staff/{staff_id}/reset-password/ — returns a new random password once."""

    permission_classes = [IsPlatformAdmin]

    def post(self, request, merchant_id, staff_id):
        staff = (
            MerchantStaff.objects.select_related("user")
            .filter(pk=staff_id, merchant_id=merchant_id)
            .first()
        )
        if staff is None:
            raise NotFound({"code": "STAFF_NOT_FOUND", "message": "Staff member not found."})
        password = _generate_password()
        staff.user.set_password(password)
        staff.user.save(update_fields=["password"])
        AdminActionLog.objects.create(
            admin=request.user,
            action_type="merchant_staff_password_reset",
            target_type="merchant",
            target_id=merchant_id,
            reason="",
            metadata={"email": staff.user.email},
        )
        return Response({"email": staff.user.email, "generated_password": password})


class AdminMerchantStatusView(APIView):
    """PATCH /api/v1/admin/merchants/{id}/status/ — suspend or reactivate merchant."""

    permission_classes = [IsPlatformAdmin]

    def patch(self, request, merchant_id):
        merchant = Merchant.objects.filter(pk=merchant_id).first()
        if merchant is None:
            raise NotFound({"code": "MERCHANT_NOT_FOUND", "message": "Merchant not found."})

        serializer = AdminMerchantStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        next_status = serializer.validated_data["status"]
        reason = serializer.validated_data.get("reason", "").strip()
        prev_status = merchant.status

        with transaction.atomic():
            merchant.status = next_status
            merchant.save(update_fields=["status", "updated_at"])
            AdminActionLog.objects.create(
                admin=request.user,
                action_type=(
                    "merchant_suspended"
                    if next_status == Merchant.Status.SUSPENDED
                    else "merchant_reactivated"
                ),
                target_type="merchant",
                target_id=merchant.id,
                reason=reason,
                metadata={"from": prev_status, "to": next_status},
            )

        return Response(AdminMerchantListSerializer(merchant).data)


class AdminRiderListView(APIView):
    """GET /api/v1/admin/riders/"""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        qs = (
            Rider.objects.select_related("user", "zone")
            .annotate(
                total_deliveries=Count(
                    "assignments",
                    filter=Q(assignments__status=DeliveryAssignment.Status.DELIVERED),
                )
            )
            .order_by("-created_at")
        )
        return Response(AdminRiderSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AdminRiderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        name = serializer.validated_data["name"].strip()
        parts = name.split(" ", 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ""
        phone = serializer.validated_data["phone_number"]
        digits = phone.lstrip("+")

        base_username = f"rider_{digits}"
        username = base_username
        idx = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}_{idx}"
            idx += 1

        with transaction.atomic():
            user = User.objects.create(
                username=username, first_name=first_name, last_name=last_name
            )
            user.set_unusable_password()
            user.save(update_fields=["password"])
            rider = Rider.objects.create(
                user=user,
                phone_number=phone,
                vehicle_type=serializer.validated_data["vehicle_type"],
                zone=serializer.validated_data.get("zone"),
                verification_status=serializer.validated_data["verification_status"],
                is_online=False,
            )
            AdminActionLog.objects.create(
                admin=request.user,
                action_type="rider_created",
                target_type="rider",
                target_id=rider.id,
                reason="Created from admin panel.",
                metadata={"phone_number": phone, "name": name},
            )

        return Response(
            AdminRiderSerializer(rider).data,
            status=status.HTTP_201_CREATED,
        )


class AdminRiderVerifyView(APIView):
    """PATCH /api/v1/admin/riders/{id}/verify/ — approve or reject rider."""

    permission_classes = [IsPlatformAdmin]

    def patch(self, request, rider_id):
        rider = Rider.objects.select_related("user", "zone").filter(pk=rider_id).first()
        if rider is None:
            raise NotFound({"code": "RIDER_NOT_FOUND", "message": "Rider not found."})

        serializer = AdminRiderVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        next_status = serializer.validated_data["verification_status"]
        reason = serializer.validated_data.get("reason", "").strip()
        prev_status = rider.verification_status

        with transaction.atomic():
            rider.verification_status = next_status
            rider.save(update_fields=["verification_status", "updated_at"])
            AdminActionLog.objects.create(
                admin=request.user,
                action_type=f"rider_{next_status}",
                target_type="rider",
                target_id=rider.id,
                reason=reason,
                metadata={"from": prev_status, "to": next_status},
            )

        return Response(AdminRiderSerializer(rider).data)


class AdminOrderListView(APIView):
    """GET /api/v1/admin/orders/?status=&merchant=&zone=&date_from=&date_to=&search="""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        qs = (
            Order.objects.select_related("user__customer_profile", "merchant")
            .prefetch_related("items")
            .order_by("-created_at")
        )
        status_filter = request.query_params.get("status")
        merchant_id = request.query_params.get("merchant")
        zone_name = request.query_params.get("zone")
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        search = request.query_params.get("search")

        if status_filter:
            qs = qs.filter(status=status_filter)
        if merchant_id:
            qs = qs.filter(merchant_id=merchant_id)
        if zone_name:
            qs = qs.filter(zone_name_snapshot__icontains=zone_name.strip())
        if date_from:
            qs = qs.filter(created_at__date__gte=date_from)
        if date_to:
            qs = qs.filter(created_at__date__lte=date_to)
        if search:
            q = search.strip()
            qs = qs.filter(
                Q(order_number__icontains=q)
                | Q(user__customer_profile__phone_number__icontains=q)
            )

        return Response(AdminOrderListSerializer(qs, many=True).data)


class AdminOrderDetailView(APIView):
    """GET /api/v1/admin/orders/{id}/"""

    permission_classes = [IsPlatformAdmin]

    def get(self, request, order_id):
        order = (
            Order.objects.select_related("user__customer_profile")
            .prefetch_related("items", "status_history")
            .filter(pk=order_id)
            .first()
        )
        if order is None:
            raise NotFound({"code": "ORDER_NOT_FOUND", "message": "Order not found."})
        return Response(AdminOrderDetailSerializer(order).data)


class AdminOrderCancelView(APIView):
    """POST /api/v1/admin/orders/{id}/cancel/ — force cancel non-delivered orders."""

    permission_classes = [IsPlatformAdmin]

    def post(self, request, order_id):
        order = Order.objects.filter(pk=order_id).first()
        if order is None:
            raise NotFound({"code": "ORDER_NOT_FOUND", "message": "Order not found."})

        if order.status in (Order.Status.DELIVERED, Order.Status.CANCELLED):
            return Response(
                {
                    "code": "INVALID_CANCEL_STATE",
                    "message": f"Cannot cancel an order that is already '{order.status}'.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = AdminOrderCancelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data["reason"].strip()
        prev_status = order.status

        with transaction.atomic():
            order.status = Order.Status.CANCELLED
            order.save(update_fields=["status", "updated_at"])
            OrderStatusHistory.objects.create(
                order=order,
                status=Order.Status.CANCELLED,
                note=f"Cancelled by admin: {reason}",
            )
            AdminActionLog.objects.create(
                admin=request.user,
                action_type="order_cancelled",
                target_type="order",
                target_id=order.id,
                reason=reason,
                metadata={"from": prev_status, "order_number": order.order_number},
            )

        order = (
            Order.objects.select_related("user__customer_profile")
            .prefetch_related("items", "status_history")
            .get(pk=order.pk)
        )
        return Response(AdminOrderDetailSerializer(order).data)


class AdminCategoryViewSet(viewsets.ModelViewSet):
    """
    GET/POST/PATCH/DELETE /api/v1/admin/categories/
    Soft-deactivates on DELETE (never hard-deletes categories).
    """

    serializer_class = AdminCategorySerializer
    permission_classes = [IsPlatformAdmin]
    pagination_class = None
    queryset = (
        Category.objects.annotate(product_total=Count("products", distinct=True))
        .order_by("sort_order", "name")
    )

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()
        with transaction.atomic():
            category.is_active = False
            category.save(update_fields=["is_active", "updated_at"])
            AdminActionLog.objects.create(
                admin=request.user,
                action_type="category_deactivated",
                target_type="category",
                target_id=category.id,
                reason="Deactivated from admin panel.",
            )
        return Response(self.get_serializer(category).data, status=status.HTTP_200_OK)


class AdminZoneListView(APIView):
    """GET /api/v1/admin/zones/ — read-only summary of configured zones."""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        zones = ServiceZone.objects.annotate(
            merchant_total=Count("merchants", distinct=True),
            rider_total=Count("riders", distinct=True),
        ).order_by("name")
        return Response(AdminZoneSerializer(zones, many=True).data)
