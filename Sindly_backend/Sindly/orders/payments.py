"""
Cashfree Payment Gateway integration (REST, no SDK dependency).

* Outbound: create order / get order / terminate order.
* Inbound: webhook signature verification + idempotent order state changes.

SECURITY: `verify_webhook_signature` is the only gate for the webhook; it
fails closed (no secret configured => every webhook is rejected).
"""
import base64
import hashlib
import hmac
import json
import logging
import urllib.error
import urllib.request
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.db.models import F

logger = logging.getLogger(__name__)
HTTP_TIMEOUT_SECONDS = 15


class CashfreeError(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.CASHFREE_APP_ID and settings.CASHFREE_SECRET_KEY)


def _base_url() -> str:
    return (
        "https://api.cashfree.com/pg"
        if settings.CASHFREE_ENVIRONMENT == "PRODUCTION"
        else "https://sandbox.cashfree.com/pg"
    )


def _request(method: str, path: str, body: dict | None = None) -> dict:
    req = urllib.request.Request(
        f"{_base_url()}{path}",
        method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={
            "x-client-id": settings.CASHFREE_APP_ID,
            "x-client-secret": settings.CASHFREE_SECRET_KEY,
            "x-api-version": settings.CASHFREE_API_VERSION,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=HTTP_TIMEOUT_SECONDS) as resp:  # noqa: S310
            return json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors="replace")[:300]
        raise CashfreeError(f"Cashfree {method} {path} -> {exc.code}: {detail}") from exc
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        raise CashfreeError(f"Cashfree request failed: {exc}") from exc


def _phone10(raw: str) -> str:
    digits = "".join(ch for ch in (raw or "") if ch.isdigit())
    return digits[-10:] if len(digits) >= 10 else "9999999999"


def create_cashfree_order(order, user) -> dict:
    """Creates the Cashfree order for `order` and returns the API response."""
    profile = getattr(user, "customer_profile", None)
    customer = {
        "customer_id": f"user_{user.id}",
        "customer_phone": _phone10(getattr(profile, "phone_number", "")),
    }
    if user.email:
        customer["customer_email"] = user.email
    return _request(
        "POST",
        "/orders",
        {
            "order_id": order.order_number,
            "order_amount": float(order.total_amount),
            "order_currency": "INR",
            "customer_details": customer,
            "order_meta": {
                "notify_url": settings.CASHFREE_WEBHOOK_URL,
                "return_url": settings.CASHFREE_RETURN_URL,
            },
        },
    )


def fetch_cashfree_order(order_number: str) -> dict:
    return _request("GET", f"/orders/{order_number}")


def terminate_cashfree_order(order_number: str) -> None:
    """Best effort: stop a cancelled order from being paid later."""
    try:
        _request("PATCH", f"/orders/{order_number}", {"order_status": "TERMINATED"})
    except CashfreeError:
        logger.warning("Could not terminate Cashfree order %s", order_number, exc_info=True)


# ------------------------------------------------------------ webhook security


def verify_webhook_signature(raw_body: bytes, timestamp: str, signature: str) -> bool:
    """
    Cashfree: signature = base64(HMAC_SHA256(timestamp + rawBody, secret)).
    Constant-time compare; any missing piece => False.
    """
    secret = settings.CASHFREE_WEBHOOK_SECRET or settings.CASHFREE_SECRET_KEY
    if not secret or not timestamp or not signature:
        return False
    digest = hmac.new(
        secret.encode(), timestamp.encode() + raw_body, hashlib.sha256
    ).digest()
    expected = base64.b64encode(digest).decode()
    return hmac.compare_digest(expected, signature.strip())


# ------------------------------------------------------------- state changes


def _get_locked_payment(order_number: str):
    from .models import Payment

    return (
        Payment.objects.select_for_update()
        .select_related("order")
        .filter(gateway=Payment.Gateway.CASHFREE, gateway_order_id=order_number)
        .first()
    )


def release_and_cancel(order, note: str) -> None:
    """
    Cancels `order`, returns reserved stock, frees any coupon use, and puts the
    items back in the customer's cart so they can retry. Caller holds the
    order row lock inside transaction.atomic().
    """
    from analytics.models import CouponUsage
    from cart.models import Cart, CartItem
    from inventory.models import Inventory

    from .models import Order, OrderStatusHistory

    order.status = Order.Status.CANCELLED
    order.save(update_fields=["status", "updated_at"])
    OrderStatusHistory.objects.create(order=order, status=Order.Status.CANCELLED, note=note)
    items = list(order.items.all())
    for it in items:
        if it.variant_id:
            Inventory.objects.filter(variant_id=it.variant_id).update(
                quantity_available=F("quantity_available") + it.quantity
            )
    CouponUsage.objects.filter(order=order).delete()

    # Restore the cart (only if the user hasn't started a new one).
    cart = Cart.objects.filter(owner_user=order.user, status=Cart.Status.ACTIVE).first()
    if cart is None or (cart.items.count() == 0):
        if cart is None:
            cart = Cart.objects.create(owner_user=order.user, status=Cart.Status.ACTIVE)
        cart.items.all().delete()
        for it in items:
            if it.variant_id:
                CartItem.objects.create(
                    cart=cart, variant_id=it.variant_id, quantity=it.quantity,
                    unit_price_snapshot=it.unit_price_snapshot,
                )
        cart.merchant = order.merchant
        cart.save(update_fields=["merchant", "updated_at"])


def apply_payment_outcome(order_number: str, outcome: str, *, amount=None, cf_payment_id="", gateway_status="", raw=None) -> str:
    """
    Idempotently applies `outcome` in {"success","failed"} to the order.
    Returns one of: confirmed, cancelled, ignored, amount_mismatch, unknown_order.
    """
    from .models import Order, OrderStatusHistory, Payment

    with transaction.atomic():
        payment = _get_locked_payment(order_number)
        if payment is None:
            return "unknown_order"
        order = Order.objects.select_for_update().get(pk=payment.order_id)

        if gateway_status:
            payment.gateway_status = gateway_status[:32]
        if cf_payment_id:
            payment.gateway_transaction_id = str(cf_payment_id)[:120]
        if raw is not None:
            payment.raw_response = raw

        if outcome == "success":
            if amount is not None and Decimal(str(amount)) != payment.amount:
                logger.error("Cashfree amount mismatch for %s: got %s expected %s",
                             order_number, amount, payment.amount)
                payment.save()
                return "amount_mismatch"
            if order.status != Order.Status.PAYMENT_PENDING:
                if order.status == Order.Status.CANCELLED and payment.status != Order.PaymentStatus.PAID:
                    # Paid after we cancelled: record it loudly, needs a manual refund.
                    payment.status = Order.PaymentStatus.PAID
                    payment.save()
                    logger.critical("Payment received for CANCELLED order %s: refund required", order_number)
                else:
                    payment.save()
                return "ignored"
            payment.status = Order.PaymentStatus.PAID
            payment.save()
            order.status = Order.Status.CONFIRMED
            order.payment_status = Order.PaymentStatus.PAID
            order.save(update_fields=["status", "payment_status", "updated_at"])
            OrderStatusHistory.objects.create(
                order=order, status=Order.Status.CONFIRMED, note="Payment received. Order confirmed."
            )
            result = "confirmed"
        else:
            if order.status != Order.Status.PAYMENT_PENDING:
                payment.save()
                return "ignored"
            payment.status = Order.PaymentStatus.FAILED
            payment.save()
            order.payment_status = Order.PaymentStatus.FAILED
            order.save(update_fields=["payment_status", "updated_at"])
            release_and_cancel(order, "Payment failed or cancelled. Order cancelled.")
            result = "cancelled"

    # After commit: side effects that must not roll back the state change.
    from realtime.broadcast import broadcast_new_order, broadcast_order_status

    order.refresh_from_db()
    if result == "confirmed":
        broadcast_new_order(order)
        broadcast_order_status(order, note="Payment received. Order confirmed.")
    else:
        terminate_cashfree_order(order_number)
        broadcast_order_status(order, note="Payment failed. Order cancelled.")
    return result


def sync_from_cashfree(order) -> str:
    """Reconciliation: pull live status from Cashfree and apply it. Returns gateway order_status."""
    data = fetch_cashfree_order(order.order_number)
    cf_status = data.get("order_status", "")
    if cf_status == "PAID":
        apply_payment_outcome(
            order.order_number, "success", amount=data.get("order_amount"),
            gateway_status=cf_status, raw=data,
        )
    elif cf_status in ("EXPIRED", "TERMINATED", "TERMINATION_REQUESTED"):
        apply_payment_outcome(order.order_number, "failed", gateway_status=cf_status, raw=data)
    return cf_status
