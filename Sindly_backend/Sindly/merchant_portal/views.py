from decimal import Decimal

from catalog.images import (
    ImageValidationError,
    delete_stored_image,
    save_product_image,
)
from catalog.models import Category, Product, ProductVariant
from django.contrib.auth import authenticate, get_user_model
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from inventory.models import Inventory
from orders.models import Order, OrderStatusHistory
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .permissions import IsMerchantStaff
from .serializers import (
    ALLOWED_STATUS_TRANSITIONS,
    MerchantInventoryUpdateSerializer,
    MerchantLoginSerializer,
    MerchantOrderSerializer,
    MerchantOrderStatusUpdateSerializer,
    MerchantProductSerializer,
    MerchantStaffSerializer,
)

User = get_user_model()


class MerchantLoginView(APIView):
    """
    POST /api/v1/merchant/auth/login/

    Authenticates a MerchantStaff user by email (or username) + password
    and returns JWT access + refresh tokens along with staff/merchant info.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = MerchantLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["email"].strip()
        password = serializer.validated_data["password"]

        user = User.objects.filter(email__iexact=identifier).first()
        username = user.username if user else identifier
        authed_user = authenticate(request=request, username=username, password=password)

        if authed_user is None:
            return Response(
                {"code": "INVALID_CREDENTIALS", "message": "Invalid email or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        staff = getattr(authed_user, "merchant_staff", None)
        if staff is None or not staff.is_active:
            return Response(
                {
                    "code": "NOT_MERCHANT_STAFF",
                    "message": "This account does not have active merchant portal access.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        refresh = RefreshToken.for_user(authed_user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "staff": MerchantStaffSerializer(staff).data,
            },
            status=status.HTTP_200_OK,
        )


class MerchantMeView(APIView):
    """GET /api/v1/merchant/auth/me/"""

    permission_classes = [IsMerchantStaff]

    def get(self, request):
        return Response(MerchantStaffSerializer(request.user.merchant_staff).data)


class MerchantDashboardView(APIView):
    """
    GET /api/v1/merchant/dashboard/

    Returns today's orders count, pending orders count, total revenue
    (excluding cancelled orders), low-stock variant count, and recent orders.
    """

    permission_classes = [IsMerchantStaff]

    def get(self, request):
        merchant = request.user.merchant_staff.merchant
        today = timezone.localdate()

        orders_qs = Order.objects.filter(merchant=merchant).visible_to_merchant().prefetch_related(
            "items", "status_history"
        )
        today_orders_count = orders_qs.filter(created_at__date=today).count()
        pending_statuses = [
            Order.Status.PLACED,
            Order.Status.CONFIRMED,
            Order.Status.PREPARING,
            Order.Status.READY,
        ]
        pending_orders_count = orders_qs.filter(status__in=pending_statuses).count()
        total_revenue = (
            orders_qs.exclude(status=Order.Status.CANCELLED)
            .aggregate(total=Sum("total_amount"))["total"]
            or Decimal("0.00")
        )
        total_orders_count = orders_qs.count()
        low_stock_count = Inventory.objects.filter(
            variant__product__merchant=merchant, quantity_available__lte=5
        ).count()
        product_count = Product.objects.filter(merchant=merchant).count()

        recent_orders = orders_qs[:5]
        return Response(
            {
                "merchant_name": merchant.name,
                "today_orders_count": today_orders_count,
                "pending_orders_count": pending_orders_count,
                "total_orders_count": total_orders_count,
                "total_revenue": f"{total_revenue:.2f}",
                "low_stock_count": low_stock_count,
                "product_count": product_count,
                "recent_orders": MerchantOrderSerializer(recent_orders, many=True).data,
            }
        )


class MerchantOrderViewSet(viewsets.ReadOnlyModelViewSet):
    """
    GET /api/v1/merchant/orders/?status=...
    GET /api/v1/merchant/orders/{id}/
    """

    serializer_class = MerchantOrderSerializer
    permission_classes = [IsMerchantStaff]
    pagination_class = None

    def get_queryset(self):
        merchant = self.request.user.merchant_staff.merchant
        qs = (
            Order.objects.filter(merchant=merchant)
            .visible_to_merchant()
            .select_related("user__customer_profile")
            .prefetch_related("items", "status_history")
        )
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs


class MerchantOrderStatusUpdateView(APIView):
    """
    PATCH /api/v1/merchant/orders/{id}/status/

    Validates status transitions against ALLOWED_STATUS_TRANSITIONS and
    records every change in OrderStatusHistory.
    """

    permission_classes = [IsMerchantStaff]

    def patch(self, request, order_id):
        merchant = request.user.merchant_staff.merchant
        order = Order.objects.filter(pk=order_id, merchant=merchant).visible_to_merchant().first()
        if order is None:
            raise NotFound({"code": "ORDER_NOT_FOUND", "message": "Order not found."})

        serializer = MerchantOrderStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        next_status = serializer.validated_data["status"]
        note = serializer.validated_data.get("note", "").strip()

        allowed = ALLOWED_STATUS_TRANSITIONS.get(order.status, [])
        if next_status not in allowed:
            return Response(
                {
                    "code": "INVALID_STATUS_TRANSITION",
                    "message": f"Cannot change order status from '{order.status}' to '{next_status}'.",
                    "current_status": order.status,
                    "allowed_next_statuses": allowed,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            order.status = next_status
            if next_status == Order.Status.DELIVERED and order.payment_method == Order.PaymentMethod.COD:
                order.payment_status = Order.PaymentStatus.PAID
                order.save(update_fields=["status", "payment_status", "updated_at"])
            else:
                order.save(update_fields=["status", "updated_at"])
            OrderStatusHistory.objects.create(
                order=order,
                status=next_status,
                note=note or f"Updated to {next_status.replace('_', ' ')} by merchant.",
            )

        if next_status == Order.Status.DELIVERED:
            from analytics.services import complete_referral_if_pending

            complete_referral_if_pending(order.user)

        if next_status == Order.Status.READY:
            from delivery.services import auto_assign_rider

            auto_assign_rider(order)

        from realtime.broadcast import broadcast_order_status

        broadcast_order_status(order, note=note or f"Updated to {next_status.replace('_', ' ')} by merchant.")

        order = (
            Order.objects.select_related("user__customer_profile")
            .prefetch_related("items", "status_history")
            .get(pk=order.pk)
        )
        return Response(MerchantOrderSerializer(order).data, status=status.HTTP_200_OK)


class MerchantProductViewSet(viewsets.ModelViewSet):
    """
    GET/POST/PATCH/DELETE /api/v1/merchant/products/

    Strictly scoped to the authenticated staff member's merchant.
    """

    serializer_class = MerchantProductSerializer
    permission_classes = [IsMerchantStaff]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    pagination_class = None

    def get_queryset(self):
        merchant = self.request.user.merchant_staff.merchant
        return (
            Product.objects.filter(merchant=merchant)
            .select_related("category")
            .prefetch_related("variants__inventory")
            .order_by("-created_at")
        )

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.request.user.is_authenticated and hasattr(self.request.user, "merchant_staff"):
            ctx["merchant"] = self.request.user.merchant_staff.merchant
        return ctx

    @action(
        detail=True,
        methods=["post", "delete"],
        url_path="image",
        parser_classes=[MultiPartParser, FormParser],
    )
    def image(self, request, pk=None):
        """
        POST   /merchant/products/{id}/image/  multipart field "image" (jpg/png/webp, <=5MB)
        DELETE /merchant/products/{id}/image/  remove the current image

        Replacing or removing an image also deletes the old file from storage.
        """
        product = self.get_object()  # scoped to this merchant -> 404 otherwise
        old_url = product.image_url

        if request.method == "DELETE":
            product.image_url = ""
            product.save(update_fields=["image_url", "updated_at"])
            delete_stored_image(old_url)
            return Response(self.get_serializer(product).data)

        upload = request.FILES.get("image")
        if upload is None:
            return Response(
                {"code": "IMAGE_REQUIRED", "detail": "Attach an image file in the 'image' field."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            name = save_product_image(upload, product)
        except ImageValidationError as exc:
            return Response(
                {"code": "INVALID_IMAGE", "detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        from django.core.files.storage import default_storage

        product.image_url = request.build_absolute_uri(default_storage.url(name))
        product.save(update_fields=["image_url", "updated_at"])
        delete_stored_image(old_url)
        return Response(self.get_serializer(product).data)


class MerchantInventoryUpdateView(APIView):
    """
    PATCH /api/v1/merchant/inventory/{variant_id}/

    Updates stock quantity and/or is_in_stock flag for a variant owned
    by the authenticated staff member's merchant.
    """

    permission_classes = [IsMerchantStaff]

    def patch(self, request, variant_id):
        merchant = request.user.merchant_staff.merchant
        variant = (
            ProductVariant.objects.select_related("product", "inventory")
            .filter(pk=variant_id, product__merchant=merchant)
            .first()
        )
        if variant is None:
            raise NotFound({"code": "VARIANT_NOT_FOUND", "message": "Variant not found."})

        serializer = MerchantInventoryUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        inv, _ = Inventory.objects.get_or_create(variant=variant)
        update_fields = ["updated_at"]
        if "quantity_available" in serializer.validated_data:
            inv.quantity_available = serializer.validated_data["quantity_available"]
            update_fields.append("quantity_available")
        if "is_in_stock" in serializer.validated_data:
            inv.is_in_stock = serializer.validated_data["is_in_stock"]
            update_fields.append("is_in_stock")
        inv.save(update_fields=update_fields)

        return Response(
            {
                "variant_id": variant.id,
                "product_name": variant.product.name,
                "variant_name": variant.name,
                "quantity_available": inv.quantity_available,
                "is_in_stock": inv.is_in_stock,
            },
            status=status.HTTP_200_OK,
        )


class MerchantCategoriesView(APIView):
    """GET /api/v1/merchant/categories/ — helper list for product forms."""

    permission_classes = [IsMerchantStaff]

    def get(self, request):
        cats = Category.objects.all().order_by("sort_order", "name")
        return Response([{"id": c.id, "name": c.name} for c in cats])
