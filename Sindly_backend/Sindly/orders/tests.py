from decimal import Decimal
from unittest.mock import patch

from accounts.models import CustomerAddress
from catalog.models import Category, Product, ProductVariant
from django.test import TestCase, override_settings
from inventory.models import Inventory
from merchants.models import Merchant, ServiceZone
from rest_framework.test import APIClient

from .models import Order, Payment


@override_settings(OTP_RESEND_COOLDOWN_SECONDS=0, OTP_LOG_TO_CONSOLE=False)
class CheckoutAndOrdersApiTests(TestCase):
    """Covers checkout atomicity, stock deduction, snapshots, COD flow, and isolation."""

    def setUp(self):
        self.client = APIClient()
        self.zone = ServiceZone.objects.create(
            name="Lucknow Central",
            city="Lucknow",
            is_active=True,
            pincodes=["226001"],
        )
        self.category = Category.objects.create(name="Grocery", slug="grocery")
        self.merchant = Merchant.objects.create(
            name="Chauhan Store", slug="chauhan-store", zone=self.zone
        )
        self.product = Product.objects.create(
            merchant=self.merchant,
            category=self.category,
            name="Basmati Rice",
            slug="basmati-rice",
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="1 kg",
            sku="RICE-1KG",
            price="180.00",
        )
        self.inventory = Inventory.objects.create(
            variant=self.variant, quantity_available=5, is_in_stock=True
        )

        self.token_a = self._login("9200000001")
        self.token_b = self._login("9200000002")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token_a}")

        self.address = self.client.post(
            "/api/v1/addresses/",
            {
                "label": "home",
                "address_line": "12 Hazratganj",
                "landmark": "Near Gate 2",
                "city": "Lucknow",
                "pincode": "226001",
            },
            format="json",
        ).data

    def _login(self, phone):
        c = APIClient()
        with patch("accounts.views._generate_otp", return_value="123456"):
            c.post("/api/v1/auth/otp/request/", {"phone_number": phone}, format="json")
        resp = c.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": phone, "otp": "123456"},
            format="json",
        )
        return resp.data["access"]

    def _add_to_cart(self, quantity=2, client=None):
        c = client or self.client
        return c.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant.id, "quantity": quantity},
            format="json",
        )

    def test_checkout_requires_authentication(self):
        anon = APIClient()
        resp = anon.post(
            "/api/v1/checkout/",
            {"address_id": self.address["id"], "payment_method": "cod"},
            format="json",
        )
        self.assertEqual(resp.status_code, 401)

    def test_checkout_cod_creates_order_deducts_stock_and_clears_cart(self):
        self._add_to_cart(quantity=2)
        resp = self.client.post(
            "/api/v1/checkout/",
            {
                "address_id": self.address["id"],
                "payment_method": "cod",
                "notes": "Ring bell twice",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        data = resp.data
        self.assertEqual(data["status"], "placed")
        self.assertEqual(data["payment_method"], "cod")
        self.assertEqual(data["payment_status"], "pending")
        self.assertEqual(data["total_amount"], "360.00")
        self.assertEqual(data["zone_name_snapshot"], "Lucknow Central")
        self.assertEqual(data["notes"], "Ring bell twice")
        self.assertEqual(len(data["items"]), 1)
        self.assertEqual(len(data["status_history"]), 1)
        self.assertEqual(data["status_history"][0]["status"], "placed")
        self.assertEqual(len(data["payments"]), 1)
        self.assertEqual(data["payments"][0]["gateway"], Payment.Gateway.COD)

        # Inventory must be deducted atomically
        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.quantity_available, 3)

        # Cart must be cleared after successful checkout
        cart = self.client.get("/api/v1/cart/").data
        self.assertEqual(len(cart["items"]), 0)
        self.assertIsNone(cart["merchant_id"])

    def test_order_snapshot_is_immutable_after_price_and_product_change(self):
        self._add_to_cart(quantity=2)
        order = self.client.post(
            "/api/v1/checkout/",
            {"address_id": self.address["id"], "payment_method": "cod"},
            format="json",
        ).data

        # Simulate later catalog mutation
        self.product.name = "Premium Basmati"
        self.product.save(update_fields=["name"])
        self.variant.price = Decimal("250.00")
        self.variant.save(update_fields=["price"])

        detail = self.client.get(f"/api/v1/orders/{order['id']}/").data
        self.assertEqual(detail["total_amount"], "360.00")
        self.assertEqual(detail["items"][0]["product_name_snapshot"], "Basmati Rice")
        self.assertEqual(detail["items"][0]["unit_price_snapshot"], "180.00")
        self.assertEqual(detail["items"][0]["line_total"], "360.00")

    def test_checkout_rejects_out_of_stock_atomically_without_clearing_cart(self):
        self._add_to_cart(quantity=3)
        # Someone else buys 4 units leaving only 1
        self.inventory.quantity_available = 1
        self.inventory.save(update_fields=["quantity_available"])

        resp = self.client.post(
            "/api/v1/checkout/",
            {"address_id": self.address["id"], "payment_method": "cod"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "OUT_OF_STOCK")
        self.assertEqual(resp.data["items"][0]["product_name"], "Basmati Rice")
        self.assertEqual(resp.data["items"][0]["available"], 1)

        # No order created, stock untouched, cart untouched
        self.assertEqual(Order.objects.count(), 0)
        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.quantity_available, 1)
        self.assertEqual(len(self.client.get("/api/v1/cart/").data["items"]), 1)

    def test_checkout_rejects_empty_cart(self):
        resp = self.client.post(
            "/api/v1/checkout/",
            {"address_id": self.address["id"], "payment_method": "cod"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "EMPTY_CART")

    def test_checkout_rejects_inactive_zone(self):
        self._add_to_cart(quantity=1)
        self.zone.is_active = False
        self.zone.save(update_fields=["is_active"])
        resp = self.client.post(
            "/api/v1/checkout/",
            {"address_id": self.address["id"], "payment_method": "cod"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "ZONE_NOT_SERVICEABLE")

    def test_orders_are_isolated_between_users(self):
        self._add_to_cart(quantity=1)
        order = self.client.post(
            "/api/v1/checkout/",
            {"address_id": self.address["id"], "payment_method": "cod"},
            format="json",
        ).data

        other = APIClient()
        other.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token_b}")
        self.assertEqual(len(other.get("/api/v1/orders/").data), 0)
        self.assertEqual(other.get(f"/api/v1/orders/{order['id']}/").status_code, 404)

    def test_online_payment_stubs_return_501(self):
        r1 = self.client.post("/api/v1/payments/online/create-order/", {}, format="json")
        self.assertEqual(r1.status_code, 501)
        self.assertEqual(r1.data["code"], "GATEWAY_NOT_CONFIGURED")

        r2 = APIClient().post("/api/v1/payments/online/webhook/", {}, format="json")
        self.assertEqual(r2.status_code, 501)
