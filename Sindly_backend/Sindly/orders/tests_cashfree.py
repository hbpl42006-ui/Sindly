import base64
import hashlib
import hmac
import json
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from accounts.models import CustomerProfile
from analytics.models import Coupon, CouponUsage
from cart.models import Cart
from catalog.models import Category, Product, ProductVariant
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from inventory.models import Inventory
from merchant_portal.models import MerchantStaff
from merchants.models import Merchant, ServiceZone
from rest_framework.test import APIClient

from . import payments
from .models import Order, Payment

User = get_user_model()
SECRET = "test-secret-key"
CF = dict(CASHFREE_APP_ID="app-id", CASHFREE_SECRET_KEY=SECRET, CASHFREE_WEBHOOK_SECRET="", CASHFREE_ENVIRONMENT="SANDBOX")
WEBHOOK = "/api/v1/payments/cashfree/webhook/"


def sign(body: bytes, ts="1700000000", secret=SECRET):
    return base64.b64encode(hmac.new(secret.encode(), ts.encode() + body, hashlib.sha256).digest()).decode()


def event(order_number, kind="PAYMENT_SUCCESS_WEBHOOK", amount="360.00", status="SUCCESS"):
    return json.dumps({
        "type": kind,
        "data": {"order": {"order_id": order_number},
                 "payment": {"cf_payment_id": 98765, "payment_status": status, "payment_amount": float(amount)}},
    }).encode()


@override_settings(**CF)
class CashfreeBase(TestCase):
    def setUp(self):
        zone = ServiceZone.objects.create(name="Z", city="Lucknow", is_active=True, pincodes=["226001"])
        cat = Category.objects.create(name="G", slug="g")
        self.merchant = Merchant.objects.create(name="Shop", slug="shop", zone=zone)
        p = Product.objects.create(merchant=self.merchant, category=cat, name="Rice", slug="rice", is_active=True)
        self.variant = ProductVariant.objects.create(product=p, name="1kg", sku="R1", price="180.00")
        Inventory.objects.create(variant=self.variant, quantity_available=100, is_in_stock=True)
        self.user = User.objects.create_user(username="phone_919100000001")
        CustomerProfile.objects.create(user=self.user, phone_number="+919100000001", phone_verified=True)
        self.api = APIClient()
        self.api.force_authenticate(self.user)
        self.addr = self.api.post("/api/v1/addresses/", {
            "label": "home", "address_line": "12 Road", "city": "Lucknow", "pincode": "226001"}, format="json").data["id"]
        staff_user = User.objects.create_user(username="s@t.com", email="s@t.com", password="Pass12345!")
        MerchantStaff.objects.create(user=staff_user, merchant=self.merchant, role="owner")
        self.merchant_api = APIClient()
        self.merchant_api.force_authenticate(staff_user)

    def stock(self):
        return Inventory.objects.get(variant=self.variant).quantity_available

    def add_to_cart(self, qty=2):
        r = self.api.post("/api/v1/cart/items/", {"variant_id": self.variant.id, "quantity": qty}, format="json")
        self.assertIn(r.status_code, (200, 201), r.data)

    def checkout(self, method="cashfree", **extra):
        with patch("orders.payments._request", return_value={"payment_session_id": "session_abc", "order_status": "ACTIVE"}) as req:
            r = self.api.post("/api/v1/checkout/", {"address_id": self.addr, "payment_method": method, **extra}, format="json")
        return r, req

    def webhook(self, body, signature=None, ts="1700000000", with_headers=True):
        headers = {}
        if with_headers:
            headers = {"HTTP_X_WEBHOOK_SIGNATURE": signature if signature is not None else sign(body, ts),
                       "HTTP_X_WEBHOOK_TIMESTAMP": ts}
        with patch("orders.payments._request"), patch("realtime.broadcast.broadcast_new_order") as bn, \
                patch("realtime.broadcast.broadcast_order_status") as bs:
            r = APIClient().post(WEBHOOK, data=body, content_type="application/json", **headers)
        self.bn, self.bs = bn, bs
        return r

    def pending_order(self, qty=2, **extra):
        self.add_to_cart(qty)
        r, _ = self.checkout(**extra)
        self.assertEqual(r.status_code, 201, r.data)
        return Order.objects.get(pk=r.data["id"])


class CheckoutCashfreeTests(CashfreeBase):
    def test_cashfree_checkout_creates_payment_pending_order_and_reserves_stock(self):
        self.add_to_cart(2)
        r, req = self.checkout()
        self.assertEqual(r.status_code, 201, r.data)
        order = Order.objects.get(pk=r.data["id"])
        self.assertEqual(order.status, Order.Status.PAYMENT_PENDING)
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)
        self.assertEqual(self.stock(), 98)  # reserved
        self.assertEqual(r.data["online_payment"]["payment_session_id"], "session_abc")
        pay = Payment.objects.get(order=order)
        self.assertEqual((pay.gateway, pay.method, pay.gateway_order_id, pay.gateway_payment_session_id),
                         ("cashfree", "cashfree", order.order_number, "session_abc"))
        method, path, body = req.call_args[0]
        self.assertEqual((method, path, body["order_id"], body["order_amount"]), ("POST", "/orders", order.order_number, 360.0))
        self.assertEqual(body["customer_details"]["customer_phone"], "9100000001")
        self.assertEqual(Cart.objects.get(owner_user=self.user).items.count(), 0)

    def test_amount_sent_to_cashfree_is_after_discount(self):
        Coupon.objects.create(code="SAVE50", discount_type="flat", discount_value="50", min_order_value="100")
        self.add_to_cart(2)
        r, req = self.checkout(coupon_code="SAVE50")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["total_amount"], "310.00")
        self.assertEqual(req.call_args[0][2]["order_amount"], 310.0)

    def test_unpaid_order_hidden_from_merchant_and_no_new_order_broadcast(self):
        with patch("realtime.broadcast.broadcast_new_order") as bn:
            order = self.pending_order()
            bn.assert_not_called()
        self.assertEqual(self.merchant_api.get("/api/v1/merchant/orders/").data, [])
        r = self.merchant_api.patch(f"/api/v1/merchant/orders/{order.id}/status/", {"status": "confirmed"}, format="json")
        self.assertIn(r.status_code, (400, 404))
        self.assertEqual(Order.objects.get(pk=order.pk).status, Order.Status.PAYMENT_PENDING)

    def test_gateway_down_rolls_back_reservation(self):
        self.add_to_cart(2)
        with patch("orders.payments._request", side_effect=payments.CashfreeError("down")):
            r = self.api.post("/api/v1/checkout/", {"address_id": self.addr, "payment_method": "cashfree"}, format="json")
        self.assertEqual(r.status_code, 502)
        self.assertEqual(r.data["code"], "PAYMENT_GATEWAY_ERROR")
        self.assertEqual(self.stock(), 100)
        self.assertEqual(Order.objects.get().status, Order.Status.CANCELLED)
        self.assertEqual(Cart.objects.get(owner_user=self.user).items.count(), 1)  # cart restored

    @override_settings(CASHFREE_APP_ID="", CASHFREE_SECRET_KEY="")
    def test_not_configured_returns_503_and_creates_nothing(self):
        self.add_to_cart(1)
        r, _ = self.checkout()
        self.assertEqual((r.status_code, r.data["code"]), (503, "GATEWAY_NOT_CONFIGURED"))
        self.assertEqual(Order.objects.count(), 0)


class CodRegressionTests(CashfreeBase):
    def test_cod_flow_unchanged(self):
        self.add_to_cart(2)
        with patch("orders.payments._request") as req:
            r = self.api.post("/api/v1/checkout/", {"address_id": self.addr, "payment_method": "cod"}, format="json")
        req.assert_not_called()
        self.assertEqual(r.status_code, 201, r.data)
        self.assertNotIn("online_payment", r.data)
        order = Order.objects.get(pk=r.data["id"])
        self.assertEqual((order.status, order.payment_method), ("placed", "cod"))
        self.assertEqual(Payment.objects.get(order=order).gateway, "cod")
        self.assertEqual(self.stock(), 98)
        self.assertEqual(len(self.merchant_api.get("/api/v1/merchant/orders/").data), 1)

    @override_settings(CASHFREE_APP_ID="", CASHFREE_SECRET_KEY="")
    def test_cod_works_without_any_cashfree_config(self):
        self.add_to_cart(1)
        r = self.api.post("/api/v1/checkout/", {"address_id": self.addr, "payment_method": "cod"}, format="json")
        self.assertEqual(r.status_code, 201)


class WebhookTests(CashfreeBase):
    def test_valid_signature_success_confirms_order(self):
        order = self.pending_order()
        r = self.webhook(event(order.order_number))
        self.assertEqual((r.status_code, r.json()["status"]), (200, "confirmed"))
        order.refresh_from_db()
        pay = Payment.objects.get(order=order)
        self.assertEqual((order.status, order.payment_status), ("confirmed", "paid"))
        self.assertEqual((pay.status, pay.gateway_transaction_id, pay.gateway_status), ("paid", "98765", "SUCCESS"))
        self.assertEqual(self.stock(), 98)
        self.bn.assert_called_once()   # merchant notified now
        self.bs.assert_called_once()   # customer real-time update
        self.assertEqual(len(self.merchant_api.get("/api/v1/merchant/orders/").data), 1)

    def test_invalid_missing_or_unconfigured_signature_rejected_and_order_untouched(self):
        order = self.pending_order()
        body = event(order.order_number)
        cases = [
            self.webhook(body, signature="bm90LWEtcmVhbC1zaWduYXR1cmU="),
            self.webhook(body, signature=sign(body, secret="wrong-secret")),
            self.webhook(body, signature=sign(body, ts="1"), ts="2"),       # signed other timestamp
            self.webhook(body, with_headers=False),
            self.webhook(body, signature=""),
        ]
        for r in cases:
            self.assertEqual(r.status_code, 401)
        tampered = self.webhook(body.replace(b"360.0", b"1.0"), signature=sign(body))
        self.assertEqual(tampered.status_code, 401)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PAYMENT_PENDING)
        self.assertEqual(order.payment_status, "pending")
        self.bn.assert_not_called()

    @override_settings(CASHFREE_SECRET_KEY="", CASHFREE_WEBHOOK_SECRET="")
    def test_fails_closed_when_no_secret_configured(self):
        order = self.pending_order() if False else None
        body = event("SND-X")
        r = APIClient().post(WEBHOOK, data=body, content_type="application/json",
                             HTTP_X_WEBHOOK_SIGNATURE=sign(body, secret=""), HTTP_X_WEBHOOK_TIMESTAMP="1700000000")
        self.assertEqual(r.status_code, 401)

    @override_settings(CASHFREE_WEBHOOK_SECRET="dedicated-webhook-secret")
    def test_dedicated_webhook_secret_takes_precedence(self):
        order = self.pending_order()
        body = event(order.order_number)
        self.assertEqual(self.webhook(body, signature=sign(body, secret=SECRET)).status_code, 401)
        self.assertEqual(self.webhook(body, signature=sign(body, secret="dedicated-webhook-secret")).status_code, 200)

    def test_failed_payment_cancels_order_releases_stock_coupon_and_restores_cart(self):
        coupon = Coupon.objects.create(code="SAVE50", discount_type="flat", discount_value="50", min_order_value="100")
        self.add_to_cart(2)
        r, _ = self.checkout(coupon_code="SAVE50")
        order = Order.objects.get(pk=r.data["id"])
        self.assertEqual((self.stock(), CouponUsage.objects.count()), (98, 1))
        resp = self.webhook(event(order.order_number, "PAYMENT_FAILED_WEBHOOK", "310.00", "FAILED"))
        self.assertEqual(resp.json()["status"], "cancelled")
        order.refresh_from_db()
        self.assertEqual((order.status, order.payment_status), ("cancelled", "failed"))
        self.assertEqual(self.stock(), 100)                       # stock released
        self.assertEqual(CouponUsage.objects.count(), 0)          # coupon usable again
        cart = Cart.objects.get(owner_user=self.user)
        self.assertEqual((cart.items.count(), cart.items.first().quantity, cart.merchant), (1, 2, self.merchant))
        self.bs.assert_called_once()
        self.bn.assert_not_called()
        self.assertEqual(self.merchant_api.get("/api/v1/merchant/orders/").data, [])  # never shown to the store

    def test_user_dropped_cancels_order_too(self):
        order = self.pending_order()
        r = self.webhook(event(order.order_number, "PAYMENT_USER_DROPPED_WEBHOOK", status="USER_DROPPED"))
        self.assertEqual(r.json()["status"], "cancelled")
        self.assertEqual(self.stock(), 100)
        self.assertEqual(Order.objects.get(pk=order.pk).status, "cancelled")

    def test_idempotent_and_late_failure_cannot_undo_confirmed_order(self):
        order = self.pending_order()
        self.webhook(event(order.order_number))
        self.assertEqual(self.webhook(event(order.order_number)).json()["status"], "ignored")  # retry
        self.assertEqual(self.webhook(event(order.order_number, "PAYMENT_FAILED_WEBHOOK", status="FAILED")).json()["status"], "ignored")
        order.refresh_from_db()
        self.assertEqual((order.status, self.stock()), ("confirmed", 98))

    def test_amount_mismatch_never_confirms(self):
        order = self.pending_order()
        r = self.webhook(event(order.order_number, amount="1.00"))
        self.assertEqual(r.json()["status"], "amount_mismatch")
        self.assertEqual(Order.objects.get(pk=order.pk).status, Order.Status.PAYMENT_PENDING)

    def test_unknown_order_and_unrelated_events_are_acknowledged_safely(self):
        self.assertEqual(self.webhook(event("SND-NOPE")).json()["status"], "unknown_order")
        other = json.dumps({"type": "REFUND_STATUS_WEBHOOK", "data": {}}).encode()
        self.assertEqual(self.webhook(other).json()["status"], "ignored")


class PaymentStatusEndpointTests(CashfreeBase):
    def test_syncs_paid_status_when_webhook_missed(self):
        order = self.pending_order()
        live = {"order_status": "PAID", "order_amount": 360.0}
        with patch("orders.payments._request", return_value=live), patch("realtime.broadcast.broadcast_new_order"), \
                patch("realtime.broadcast.broadcast_order_status"):
            r = self.api.get(f"/api/v1/orders/{order.id}/payment-status/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual((r.data["order_status"], r.data["payment_status"], r.data["is_final"]), ("confirmed", "paid", True))

    def test_still_pending_and_expired(self):
        order = self.pending_order()
        with patch("orders.payments._request", return_value={"order_status": "ACTIVE"}):
            r = self.api.get(f"/api/v1/orders/{order.id}/payment-status/")
        self.assertEqual((r.data["order_status"], r.data["is_final"]), ("payment_pending", False))
        with patch("orders.payments._request", return_value={"order_status": "EXPIRED"}), patch("realtime.broadcast.broadcast_order_status"):
            r = self.api.get(f"/api/v1/orders/{order.id}/payment-status/")
        self.assertEqual((r.data["order_status"], self.stock()), ("cancelled", 100))

    def test_gateway_error_falls_back_to_local_state_and_is_owner_scoped(self):
        order = self.pending_order()
        with patch("orders.payments._request", side_effect=payments.CashfreeError("x")):
            r = self.api.get(f"/api/v1/orders/{order.id}/payment-status/")
        self.assertEqual((r.status_code, r.data["order_status"]), (200, "payment_pending"))
        stranger = APIClient()
        stranger.force_authenticate(User.objects.create_user(username="other"))
        self.assertEqual(stranger.get(f"/api/v1/orders/{order.id}/payment-status/").status_code, 404)


class ExpirePendingCommandTests(CashfreeBase):
    def test_stale_unpaid_orders_are_cancelled_and_stock_released(self):
        order = self.pending_order()
        Order.objects.filter(pk=order.pk).update(created_at=timezone.now() - timedelta(hours=2))
        with patch("orders.payments._request", return_value={"order_status": "ACTIVE"}), patch("realtime.broadcast.broadcast_order_status"):
            call_command("expire_pending_payments")
        self.assertEqual((Order.objects.get(pk=order.pk).status, self.stock()), ("cancelled", 100))

    def test_fresh_orders_left_alone(self):
        order = self.pending_order()
        call_command("expire_pending_payments")
        self.assertEqual(Order.objects.get(pk=order.pk).status, "payment_pending")
