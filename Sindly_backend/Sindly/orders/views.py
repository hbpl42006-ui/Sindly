import json
import logging
from decimal import Decimal

from accounts.models import CustomerAddress
from django.conf import settings
from cart.models import Cart
from django.db import transaction
from django.db.models import F
from inventory.models import Inventory
from merchants.models import ServiceZone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from django.http import HttpResponse
from rest_framework import status, viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from . import payments as cashfree
from .models import Order, OrderItem, OrderStatusHistory, Payment
from .serializers import (
    CheckoutSerializer,
    OrderDetailSerializer,
    OrderListSerializer,
)

logger = logging.getLogger(__name__)


class CheckoutView(APIView):
    """
    POST /api/v1/checkout/

    Atomically validates the authenticated user's cart, delivery address,
    active service zone, and current stock levels; creates an immutable
    Order + OrderItems + initial OrderStatusHistory + Payment; deducts
    inventory; and clears the cart.
    """

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "checkout"

    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        address_id = serializer.validated_data["address_id"]
        payment_method = serializer.validated_data["payment_method"]
        notes = serializer.validated_data.get("notes", "").strip()
        coupon_code = serializer.validated_data.get("coupon_code", "").strip()
        if payment_method == Order.PaymentMethod.ONLINE:  # legacy alias
            payment_method = Order.PaymentMethod.CASHFREE
        is_online = payment_method == Order.PaymentMethod.CASHFREE
        if is_online and not cashfree.is_configured():
            return Response(
                {
                    "code": "GATEWAY_NOT_CONFIGURED",
                    "message": "Online payment is not available right now. Please use Cash on Delivery.",
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        with transaction.atomic():
            cart = (
                Cart.objects.select_related("merchant")
                .filter(owner_user=request.user, status=Cart.Status.ACTIVE)
                .first()
            )
            if cart is None or cart.is_empty or cart.merchant is None:
                return Response(
                    {
                        "code": "EMPTY_CART",
                        "message": "Your cart is empty. Add items before checking out.",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            address = (
                CustomerAddress.objects.select_related("zone")
                .filter(pk=address_id, user=request.user)
                .first()
            )
            if address is None:
                return Response(
                    {
                        "code": "ADDRESS_NOT_FOUND",
                        "message": "Please select a valid saved delivery address.",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            zone = address.zone if (address.zone and address.zone.is_active) else None
            if zone is None:
                zone = ServiceZone.find_matching_zone(
                    pincode=address.pincode,
                    latitude=address.latitude,
                    longitude=address.longitude,
                )
            if zone is None:
                return Response(
                    {
                        "code": "ZONE_NOT_SERVICEABLE",
                        "message": "Sorry, we currently do not deliver to the selected address.",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            cart_items = list(
                cart.items.select_related("variant__product", "variant__inventory").all()
            )
            variant_ids = [ci.variant_id for ci in cart_items]
            locked_inventories = {
                inv.variant_id: inv
                for inv in Inventory.objects.select_for_update().filter(
                    variant_id__in=variant_ids
                )
            }

            stock_issues = []
            for ci in cart_items:
                variant = ci.variant
                inventory = locked_inventories.get(ci.variant_id)
                if not variant.is_purchasable:
                    stock_issues.append(
                        {
                            "variant_id": variant.id,
                            "product_name": variant.product.name,
                            "variant_name": variant.name,
                            "requested": ci.quantity,
                            "available": 0,
                            "reason": "unavailable",
                        }
                    )
                elif inventory is None or not inventory.has_stock_for(ci.quantity):
                    available = (
                        inventory.quantity_available
                        if (inventory and inventory.is_in_stock)
                        else 0
                    )
                    stock_issues.append(
                        {
                            "variant_id": variant.id,
                            "product_name": variant.product.name,
                            "variant_name": variant.name,
                            "requested": ci.quantity,
                            "available": available,
                            "reason": "out_of_stock" if available == 0 else "insufficient_stock",
                        }
                    )

            if stock_issues:
                first_issue = stock_issues[0]
                if first_issue["available"] == 0:
                    msg = f"{first_issue['product_name']} ({first_issue['variant_name']}) is out of stock."
                else:
                    msg = (
                        f"Only {first_issue['available']} left for "
                        f"{first_issue['product_name']} ({first_issue['variant_name']})."
                    )
                return Response(
                    {
                        "code": "OUT_OF_STOCK",
                        "message": msg,
                        "items": stock_issues,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Recompute totals strictly from current authoritative variant prices.
            subtotal = sum(
                (ci.variant.price * ci.quantity for ci in cart_items),
                start=Decimal("0.00"),
            )
            delivery_fee = Decimal("0.00")

            # Coupon is validated under a row lock (select_for_update) inside this
            # same transaction so usage limits cannot be raced past.
            coupon = None
            discount_amount = Decimal("0.00")
            if coupon_code:
                from analytics.services import CouponValidationError, validate_coupon

                try:
                    coupon, discount_amount = validate_coupon(
                        coupon_code,
                        subtotal,
                        cart.merchant_id,
                        user=request.user,
                        lock=True,
                    )
                except CouponValidationError as exc:
                    return Response(
                        {"code": exc.code, "message": exc.message},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            total_amount = subtotal + delivery_fee - discount_amount

            order = Order.objects.create(
                user=request.user,
                merchant=cart.merchant,
                merchant_name_snapshot=cart.merchant.name,
                status=Order.Status.PAYMENT_PENDING if is_online else Order.Status.PLACED,
                payment_method=payment_method,
                payment_status=Order.PaymentStatus.PENDING,
                subtotal=subtotal,
                delivery_fee=delivery_fee,
                discount_amount=discount_amount,
                coupon_code=coupon.code if coupon else "",
                total_amount=total_amount,
                address_label_snapshot=address.label,
                address_line_snapshot=address.address_line,
                landmark_snapshot=address.landmark,
                city_snapshot=address.city,
                pincode_snapshot=address.pincode,
                zone_name_snapshot=zone.name,
                latitude_snapshot=address.latitude,
                longitude_snapshot=address.longitude,
                notes=notes,
            )

            for ci in cart_items:
                variant = ci.variant
                OrderItem.objects.create(
                    order=order,
                    variant=variant,
                    product_name_snapshot=variant.product.name,
                    variant_name_snapshot=variant.name,
                    sku_snapshot=variant.sku,
                    unit_price_snapshot=variant.price,
                    quantity=ci.quantity,
                    line_total=variant.price * ci.quantity,
                )
                Inventory.objects.filter(variant_id=variant.id).update(
                    quantity_available=F("quantity_available") - ci.quantity
                )

            OrderStatusHistory.objects.create(
                order=order,
                status=Order.Status.PAYMENT_PENDING if is_online else Order.Status.PLACED,
                note="Awaiting online payment." if is_online else "Order placed successfully.",
            )

            Payment.objects.create(
                order=order,
                amount=total_amount,
                method=payment_method,
                gateway=Payment.Gateway.CASHFREE if is_online else Payment.Gateway.COD,
                gateway_order_id=order.order_number if is_online else "",
                status=Order.PaymentStatus.PENDING,
            )

            if coupon is not None:
                from analytics.models import CouponUsage

                CouponUsage.objects.create(
                    coupon=coupon,
                    user=request.user,
                    order=order,
                    discount_amount=discount_amount,
                )

            cart.items.all().delete()
            cart.merchant = None
            cart.save(update_fields=["merchant", "updated_at"])

        payment_info = None
        if is_online:
            # Network call happens OUTSIDE the DB transaction. If Cashfree is
            # unreachable we undo the reservation so no stock stays locked.
            try:
                cf = cashfree.create_cashfree_order(order, request.user)
                session_id = cf.get("payment_session_id", "")
                if not session_id:
                    raise cashfree.CashfreeError("No payment_session_id in Cashfree response")
            except cashfree.CashfreeError:
                logger.exception("Cashfree create-order failed for %s", order.order_number)
                with transaction.atomic():
                    locked = Order.objects.select_for_update().get(pk=order.pk)
                    cashfree.release_and_cancel(locked, "Could not start online payment.")
                return Response(
                    {
                        "code": "PAYMENT_GATEWAY_ERROR",
                        "message": "We couldn't start the online payment. Your cart is unchanged, please try again or use Cash on Delivery.",
                    },
                    status=status.HTTP_502_BAD_GATEWAY,
                )
            Payment.objects.filter(order=order).update(
                gateway_payment_session_id=session_id,
                gateway_status=str(cf.get("order_status", ""))[:32],
            )
            payment_info = {
                "gateway": "cashfree",
                "payment_session_id": session_id,
                "cashfree_order_id": order.order_number,
                "environment": settings.CASHFREE_ENVIRONMENT,
            }

        order = (
            Order.objects.prefetch_related("items", "status_history", "payments")
            .get(pk=order.pk)
        )
        data = OrderDetailSerializer(order).data
        if payment_info:
            data["online_payment"] = payment_info
        else:
            # COD: placed immediately, merchant is notified right away (unchanged).
            from realtime.broadcast import broadcast_new_order

            broadcast_new_order(order)
        return Response(data, status=status.HTTP_201_CREATED)


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    """
    GET /api/v1/orders/      — authenticated user's order history
    GET /api/v1/orders/{id}/ — order detail with items & status timeline
    """

    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return (
            Order.objects.filter(user=self.request.user)
            .prefetch_related("items", "status_history", "payments")
        )

    def get_serializer_class(self):
        if self.action == "retrieve":
            return OrderDetailSerializer
        return OrderListSerializer


class OnlinePaymentCreateOrderStubView(APIView):
    """
    POST /api/v1/payments/online/create-order/

    Pluggable stub for future Razorpay / Stripe integration.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request):
        return Response(
            {
                "code": "GATEWAY_NOT_CONFIGURED",
                "message": "Online payment gateway is not configured yet. Please use Cash on Delivery.",
            },
            status=status.HTTP_501_NOT_IMPLEMENTED,
        )


class OnlinePaymentWebhookStubView(APIView):
    """
    POST /api/v1/payments/online/webhook/

    Pluggable webhook verification stub for future Razorpay / Stripe callbacks.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        return Response(
            {
                "code": "GATEWAY_NOT_CONFIGURED",
                "message": "Webhook verification is not configured yet.",
            },
            status=status.HTTP_501_NOT_IMPLEMENTED,
        )


@method_decorator(csrf_exempt, name="dispatch")
class CashfreeWebhookView(APIView):
    """
    POST /api/v1/payments/cashfree/webhook/

    Called server-to-server by Cashfree (no cookies / JWT), so CSRF is exempt;
    the HMAC signature check below is the ONLY thing that authenticates it and
    is never skipped. Always verify BEFORE touching any order.
    """

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = []

    EVENTS = {
        "PAYMENT_SUCCESS_WEBHOOK": "success",
        "PAYMENT_FAILED_WEBHOOK": "failed",
        "PAYMENT_USER_DROPPED_WEBHOOK": "failed",
    }

    def post(self, request):
        raw = request._request.body  # exact bytes Cashfree signed
        signature = request.headers.get("x-webhook-signature", "")
        timestamp = request.headers.get("x-webhook-timestamp", "")
        if not cashfree.verify_webhook_signature(raw, timestamp, signature):
            logger.warning("Rejected Cashfree webhook with invalid/missing signature")
            return Response({"code": "INVALID_SIGNATURE"}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            payload = json.loads(raw)
        except ValueError:
            return Response({"code": "INVALID_PAYLOAD"}, status=status.HTTP_400_BAD_REQUEST)

        outcome = self.EVENTS.get(payload.get("type"))
        if outcome is None:
            return Response({"status": "ignored"})  # unrelated event: acknowledge
        data = payload.get("data") or {}
        order_number = (data.get("order") or {}).get("order_id", "")
        pay = data.get("payment") or {}
        result = cashfree.apply_payment_outcome(
            order_number,
            outcome,
            amount=pay.get("payment_amount") if outcome == "success" else None,
            cf_payment_id=pay.get("cf_payment_id", ""),
            gateway_status=str(pay.get("payment_status", "")),
            raw=payload,
        )
        if result == "unknown_order":
            logger.warning("Cashfree webhook for unknown order %s", order_number)
        return Response({"status": result})


class OrderPaymentStatusView(APIView):
    """
    GET /api/v1/orders/{id}/payment-status/

    Fallback for a delayed/missed webhook: asks Cashfree for the live status and
    syncs our DB if it differs, then returns the current local state.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request, order_id):
        order = Order.objects.filter(pk=order_id, user=request.user).first()
        if order is None:
            return Response({"code": "ORDER_NOT_FOUND", "message": "Order not found."}, status=404)
        gateway_status = ""
        if (
            order.payment_method == Order.PaymentMethod.CASHFREE
            and order.status == Order.Status.PAYMENT_PENDING
            and cashfree.is_configured()
        ):
            try:
                gateway_status = cashfree.sync_from_cashfree(order)
            except cashfree.CashfreeError:
                logger.warning("Cashfree status fetch failed for %s", order.order_number, exc_info=True)
            order.refresh_from_db()
        return Response(
            {
                "order_id": order.id,
                "order_status": order.status,
                "payment_status": order.payment_status,
                "payment_method": order.payment_method,
                "gateway_status": gateway_status,
                "is_final": order.status != Order.Status.PAYMENT_PENDING,
            }
        )


class CashfreeReturnView(APIView):
    """
    GET /api/v1/payments/cashfree/return/?order_id=...
    Browser/WebView lands here after Cashfree checkout. It carries no authority:
    the app confirms the real result via the webhook / payment-status endpoint.
    """

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return HttpResponse(
            "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'>"
            "<body style='font-family:sans-serif;text-align:center;margin-top:20vh'>"
            "<h2>Processing your payment...</h2><p>You can return to the Sindly app.</p>",
            content_type="text/html",
        )
