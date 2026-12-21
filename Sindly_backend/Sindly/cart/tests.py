from unittest.mock import patch

from catalog.models import Category, Product, ProductVariant
from django.test import TestCase, override_settings
from inventory.models import Inventory
from merchants.models import Merchant
from rest_framework.test import APIClient


class CartApiTests(TestCase):
    """
    Covers the Phase 2 acceptance checklist items that are backend-only:
    stock limits, owner isolation, duplicate-variant aggregation, and
    price computation (documentation section "Phase 2 definition of done").
    """

    def setUp(self):
        self.client = APIClient()
        self.category = Category.objects.create(name="Grocery", slug="grocery")

        self.merchant_a = Merchant.objects.create(name="Store A", slug="store-a")
        self.merchant_b = Merchant.objects.create(name="Store B", slug="store-b")

        self.product_a = Product.objects.create(
            merchant=self.merchant_a, category=self.category, name="Rice", slug="rice"
        )
        self.variant_a = ProductVariant.objects.create(
            product=self.product_a, name="1 kg", sku="A-RICE-1KG", price="100.00"
        )
        Inventory.objects.create(variant=self.variant_a, quantity_available=10)

        self.product_b = Product.objects.create(
            merchant=self.merchant_b, category=self.category, name="Milk", slug="milk"
        )
        self.variant_b = ProductVariant.objects.create(
            product=self.product_b, name="1 L", sku="B-MILK-1L", price="50.00"
        )
        Inventory.objects.create(variant=self.variant_b, quantity_available=5)

    def _guest_header(self, guest_id):
        return {"HTTP_X_GUEST_ID": guest_id} if guest_id else {}

    def test_add_item_creates_cart_and_returns_guest_header(self):
        resp = self.client.post(
            "/api/v1/cart/items/", {"variant_id": self.variant_a.id, "quantity": 2}, format="json"
        )
        self.assertEqual(resp.status_code, 201)
        self.assertIn("X-Guest-Id", resp)
        self.assertEqual(resp.data["subtotal"], "200.00")
        self.assertEqual(resp.data["total_quantity"], 2)

    def test_duplicate_variant_add_aggregates_quantity_not_duplicate_rows(self):
        resp = self.client.post(
            "/api/v1/cart/items/", {"variant_id": self.variant_a.id, "quantity": 2}, format="json"
        )
        guest_id = resp["X-Guest-Id"]
        resp2 = self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_a.id, "quantity": 3},
            format="json",
            **self._guest_header(guest_id),
        )
        self.assertEqual(resp2.status_code, 201)
        self.assertEqual(len(resp2.data["items"]), 1)
        self.assertEqual(resp2.data["items"][0]["quantity"], 5)
        self.assertEqual(resp2.data["subtotal"], "500.00")

    def test_cross_merchant_add_returns_409_conflict(self):
        resp = self.client.post(
            "/api/v1/cart/items/", {"variant_id": self.variant_a.id, "quantity": 1}, format="json"
        )
        guest_id = resp["X-Guest-Id"]
        resp2 = self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_b.id, "quantity": 1},
            format="json",
            **self._guest_header(guest_id),
        )
        self.assertEqual(resp2.status_code, 409)
        self.assertEqual(resp2.data["code"], "CART_STORE_CONFLICT")

    def test_replace_store_atomically_switches_merchant(self):
        resp = self.client.post(
            "/api/v1/cart/items/", {"variant_id": self.variant_a.id, "quantity": 1}, format="json"
        )
        guest_id = resp["X-Guest-Id"]
        resp2 = self.client.post(
            "/api/v1/cart/replace-store/",
            {"variant_id": self.variant_b.id, "quantity": 2},
            format="json",
            **self._guest_header(guest_id),
        )
        self.assertEqual(resp2.status_code, 200)
        self.assertEqual(resp2.data["merchant_id"], self.merchant_b.id)
        self.assertEqual(len(resp2.data["items"]), 1)
        self.assertEqual(resp2.data["items"][0]["variant_id"], self.variant_b.id)

    def test_insufficient_stock_rejected(self):
        resp = self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_b.id, "quantity": 999},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "INSUFFICIENT_STOCK")

    def test_guest_carts_are_isolated_from_each_other(self):
        resp1 = self.client.post(
            "/api/v1/cart/items/", {"variant_id": self.variant_a.id, "quantity": 1}, format="json"
        )
        guest_1 = resp1["X-Guest-Id"]

        # A second, brand new guest (no header) must get an empty cart,
        # never guest_1's cart.
        resp2 = self.client.get("/api/v1/cart/")
        guest_2 = resp2["X-Guest-Id"]
        self.assertNotEqual(guest_1, guest_2)
        self.assertEqual(len(resp2.data["items"]), 0)

    def test_price_computation_uses_authoritative_variant_price(self):
        resp = self.client.post(
            "/api/v1/cart/items/", {"variant_id": self.variant_a.id, "quantity": 3}, format="json"
        )
        guest_id = resp["X-Guest-Id"]
        # Simulate a merchant price change after the item was added.
        self.variant_a.price = "120.00"
        self.variant_a.save(update_fields=["price"])

        resp2 = self.client.get("/api/v1/cart/", **self._guest_header(guest_id))
        item = resp2.data["items"][0]
        self.assertEqual(item["unit_price"], "120.00")
        self.assertEqual(item["line_total"], "360.00")
        self.assertTrue(item["price_changed"])

    def test_remove_item_clears_merchant_when_cart_becomes_empty(self):
        resp = self.client.post(
            "/api/v1/cart/items/", {"variant_id": self.variant_a.id, "quantity": 1}, format="json"
        )
        guest_id = resp["X-Guest-Id"]
        item_id = resp.data["items"][0]["id"]

        resp2 = self.client.delete(
            f"/api/v1/cart/items/{item_id}/", **self._guest_header(guest_id)
        )
        self.assertEqual(resp2.status_code, 200)
        self.assertIsNone(resp2.data["merchant_id"])
        self.assertEqual(len(resp2.data["items"]), 0)

    def test_update_item_quantity(self):
        resp = self.client.post(
            "/api/v1/cart/items/", {"variant_id": self.variant_a.id, "quantity": 1}, format="json"
        )
        guest_id = resp["X-Guest-Id"]
        item_id = resp.data["items"][0]["id"]

        resp2 = self.client.patch(
            f"/api/v1/cart/items/{item_id}/",
            {"quantity": 4},
            format="json",
            **self._guest_header(guest_id),
        )
        self.assertEqual(resp2.status_code, 200)
        self.assertEqual(resp2.data["items"][0]["quantity"], 4)

    def test_clear_cart(self):
        resp = self.client.post(
            "/api/v1/cart/items/", {"variant_id": self.variant_a.id, "quantity": 1}, format="json"
        )
        guest_id = resp["X-Guest-Id"]
        resp2 = self.client.delete("/api/v1/cart/", **self._guest_header(guest_id))
        self.assertEqual(resp2.status_code, 200)
        self.assertEqual(len(resp2.data["items"]), 0)
        self.assertIsNone(resp2.data["merchant_id"])


@override_settings(OTP_RESEND_COOLDOWN_SECONDS=0, OTP_LOG_TO_CONSOLE=False)
class CartMergeApiTests(TestCase):
    """Covers Phase 3 guest-to-authenticated cart merge and conflict resolution."""

    def setUp(self):
        self.client = APIClient()
        self.category = Category.objects.create(name="Grocery", slug="grocery")
        self.merchant_a = Merchant.objects.create(name="Store A", slug="store-a")
        self.merchant_b = Merchant.objects.create(name="Store B", slug="store-b")

        self.product_a1 = Product.objects.create(
            merchant=self.merchant_a, category=self.category, name="Rice", slug="rice"
        )
        self.variant_a1 = ProductVariant.objects.create(
            product=self.product_a1, name="1 kg", sku="A-RICE-1KG", price="100.00"
        )
        Inventory.objects.create(variant=self.variant_a1, quantity_available=5)

        self.product_a2 = Product.objects.create(
            merchant=self.merchant_a, category=self.category, name="Dal", slug="dal"
        )
        self.variant_a2 = ProductVariant.objects.create(
            product=self.product_a2, name="1 kg", sku="A-DAL-1KG", price="150.00"
        )
        Inventory.objects.create(variant=self.variant_a2, quantity_available=10)

        self.product_b = Product.objects.create(
            merchant=self.merchant_b, category=self.category, name="Milk", slug="milk"
        )
        self.variant_b = ProductVariant.objects.create(
            product=self.product_b, name="1 L", sku="B-MILK-1L", price="50.00"
        )
        Inventory.objects.create(variant=self.variant_b, quantity_available=10)

        self.token = self._login("9111111111")

    def _login(self, phone):
        with patch("accounts.views._generate_otp", return_value="123456"):
            self.client.post(
                "/api/v1/auth/otp/request/", {"phone_number": phone}, format="json"
            )
        resp = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": phone, "otp": "123456"},
            format="json",
        )
        return resp.data["access"]

    def _auth_client(self):
        c = APIClient()
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token}")
        return c

    def test_merge_requires_authentication(self):
        resp = self.client.post("/api/v1/cart/merge/", {}, format="json")
        self.assertEqual(resp.status_code, 401)

    def test_merge_moves_guest_items_into_empty_user_cart(self):
        guest_resp = self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_a1.id, "quantity": 2},
            format="json",
        )
        guest_id = guest_resp["X-Guest-Id"]

        auth = self._auth_client()
        merge_resp = auth.post(
            "/api/v1/cart/merge/", {"guest_id": guest_id}, format="json"
        )
        self.assertEqual(merge_resp.status_code, 200)
        self.assertTrue(merge_resp.data["merged"])
        self.assertEqual(merge_resp.data["cart"]["merchant_id"], self.merchant_a.id)
        self.assertEqual(merge_resp.data["cart"]["total_quantity"], 2)

        # Guest cart should now be empty (abandoned)
        guest_after = self.client.get("/api/v1/cart/", HTTP_X_GUEST_ID=guest_id)
        self.assertEqual(len(guest_after.data["items"]), 0)

    def test_merge_same_merchant_combines_duplicates_and_clamps_stock(self):
        auth = self._auth_client()
        auth.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_a1.id, "quantity": 3},
            format="json",
        )

        guest_resp = self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_a1.id, "quantity": 4},
            format="json",
        )
        guest_id = guest_resp["X-Guest-Id"]
        self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_a2.id, "quantity": 1},
            format="json",
            HTTP_X_GUEST_ID=guest_id,
        )

        merge_resp = auth.post(
            "/api/v1/cart/merge/", {"guest_id": guest_id}, format="json"
        )
        self.assertEqual(merge_resp.status_code, 200)
        self.assertTrue(merge_resp.data["merged"])
        # variant_a1 stock is 5, so 3 + 4 is clamped to 5
        items = {i["variant_id"]: i["quantity"] for i in merge_resp.data["cart"]["items"]}
        self.assertEqual(items[self.variant_a1.id], 5)
        self.assertEqual(items[self.variant_a2.id], 1)
        self.assertEqual(len(merge_resp.data["adjusted_items"]), 1)
        self.assertEqual(merge_resp.data["adjusted_items"][0]["reason"], "stock_limit")

    def test_merge_different_merchant_returns_409_without_mutating_carts(self):
        auth = self._auth_client()
        auth.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_a1.id, "quantity": 1},
            format="json",
        )
        guest_resp = self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_b.id, "quantity": 2},
            format="json",
        )
        guest_id = guest_resp["X-Guest-Id"]

        conflict = auth.post(
            "/api/v1/cart/merge/", {"guest_id": guest_id}, format="json"
        )
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.data["code"], "CART_MERGE_CONFLICT")
        self.assertEqual(conflict.data["user_cart"]["merchant_id"], self.merchant_a.id)
        self.assertEqual(conflict.data["guest_cart"]["merchant_id"], self.merchant_b.id)

        # Neither cart should have been modified
        user_cart = auth.get("/api/v1/cart/").data
        self.assertEqual(user_cart["merchant_id"], self.merchant_a.id)
        guest_cart = self.client.get("/api/v1/cart/", HTTP_X_GUEST_ID=guest_id).data
        self.assertEqual(guest_cart["merchant_id"], self.merchant_b.id)

    def test_merge_conflict_resolution_keep_user(self):
        auth = self._auth_client()
        auth.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_a1.id, "quantity": 1},
            format="json",
        )
        guest_id = self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_b.id, "quantity": 2},
            format="json",
        )["X-Guest-Id"]

        resp = auth.post(
            "/api/v1/cart/merge/",
            {"guest_id": guest_id, "resolution": "keep_user"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(resp.data["merged"])
        self.assertEqual(resp.data["cart"]["merchant_id"], self.merchant_a.id)
        self.assertEqual(
            len(self.client.get("/api/v1/cart/", HTTP_X_GUEST_ID=guest_id).data["items"]),
            0,
        )

    def test_merge_conflict_resolution_replace_with_guest(self):
        auth = self._auth_client()
        auth.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_a1.id, "quantity": 1},
            format="json",
        )
        guest_id = self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": self.variant_b.id, "quantity": 2},
            format="json",
        )["X-Guest-Id"]

        resp = auth.post(
            "/api/v1/cart/merge/",
            {"guest_id": guest_id, "resolution": "replace_with_guest"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["merged"])
        self.assertEqual(resp.data["cart"]["merchant_id"], self.merchant_b.id)
        self.assertEqual(resp.data["cart"]["total_quantity"], 2)
        self.assertEqual(
            len(self.client.get("/api/v1/cart/", HTTP_X_GUEST_ID=guest_id).data["items"]),
            0,
        )
