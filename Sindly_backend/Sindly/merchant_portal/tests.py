from decimal import Decimal

from catalog.models import Category, Product, ProductVariant
from django.contrib.auth import get_user_model
from django.test import TestCase
from inventory.models import Inventory
from merchants.models import Merchant, ServiceZone
from orders.models import Order, OrderItem, OrderStatusHistory
from rest_framework.test import APIClient

from .models import MerchantStaff

User = get_user_model()


class MerchantPortalApiTests(TestCase):
    """
    Covers merchant staff auth, order status transitions, merchant data
    isolation, product/variant CRUD, inventory updates, and dashboard stats.
    """

    def setUp(self):
        self.zone = ServiceZone.objects.create(
            name="Lucknow Central", city="Lucknow", is_active=True, pincodes=["226001"]
        )
        self.category = Category.objects.create(name="Grocery", slug="grocery")

        self.merchant_a = Merchant.objects.create(
            name="Store A", slug="store-a", zone=self.zone
        )
        self.merchant_b = Merchant.objects.create(
            name="Store B", slug="store-b", zone=self.zone
        )

        # Staff A (owner of Store A)
        self.staff_user_a = User.objects.create_user(
            username="owner_a", email="a@store.test", password="Password123!"
        )
        MerchantStaff.objects.create(
            user=self.staff_user_a,
            merchant=self.merchant_a,
            role=MerchantStaff.Role.OWNER,
        )

        # Staff B (owner of Store B)
        self.staff_user_b = User.objects.create_user(
            username="owner_b", email="b@store.test", password="Password123!"
        )
        MerchantStaff.objects.create(
            user=self.staff_user_b,
            merchant=self.merchant_b,
            role=MerchantStaff.Role.OWNER,
        )

        # Regular customer (not merchant staff)
        self.customer = User.objects.create_user(
            username="customer1", email="cust@test.com", password="Password123!"
        )

        # Products & inventory
        self.product_a = Product.objects.create(
            merchant=self.merchant_a,
            category=self.category,
            name="Rice",
            slug="rice",
        )
        self.variant_a = ProductVariant.objects.create(
            product=self.product_a, name="1 kg", sku="A-RICE-1", price="100.00"
        )
        self.inv_a = Inventory.objects.create(
            variant=self.variant_a, quantity_available=10, is_in_stock=True
        )

        self.product_b = Product.objects.create(
            merchant=self.merchant_b,
            category=self.category,
            name="Milk",
            slug="milk",
        )
        self.variant_b = ProductVariant.objects.create(
            product=self.product_b, name="1 L", sku="B-MILK-1", price="50.00"
        )
        self.inv_b = Inventory.objects.create(
            variant=self.variant_b, quantity_available=20, is_in_stock=True
        )

        # Orders
        self.order_a1 = Order.objects.create(
            user=self.customer,
            merchant=self.merchant_a,
            merchant_name_snapshot="Store A",
            status=Order.Status.PLACED,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PENDING,
            subtotal=Decimal("200.00"),
            delivery_fee=Decimal("0.00"),
            total_amount=Decimal("200.00"),
            address_line_snapshot="12 Main Rd",
            city_snapshot="Lucknow",
            pincode_snapshot="226001",
        )
        OrderItem.objects.create(
            order=self.order_a1,
            variant=self.variant_a,
            product_name_snapshot="Rice",
            variant_name_snapshot="1 kg",
            unit_price_snapshot=Decimal("100.00"),
            quantity=2,
            line_total=Decimal("200.00"),
        )
        OrderStatusHistory.objects.create(order=self.order_a1, status=Order.Status.PLACED)

        self.order_a2_cancelled = Order.objects.create(
            user=self.customer,
            merchant=self.merchant_a,
            merchant_name_snapshot="Store A",
            status=Order.Status.CANCELLED,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PENDING,
            subtotal=Decimal("500.00"),
            delivery_fee=Decimal("0.00"),
            total_amount=Decimal("500.00"),
            address_line_snapshot="12 Main Rd",
            city_snapshot="Lucknow",
            pincode_snapshot="226001",
        )

        self.order_b1 = Order.objects.create(
            user=self.customer,
            merchant=self.merchant_b,
            merchant_name_snapshot="Store B",
            status=Order.Status.PLACED,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PENDING,
            subtotal=Decimal("50.00"),
            delivery_fee=Decimal("0.00"),
            total_amount=Decimal("50.00"),
            address_line_snapshot="99 Park Rd",
            city_snapshot="Lucknow",
            pincode_snapshot="226001",
        )

        self.client_a = self._auth_client("a@store.test", "Password123!")

    def _auth_client(self, email, password):
        c = APIClient()
        resp = c.post(
            "/api/v1/merchant/auth/login/",
            {"email": email, "password": password},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
        return c

    def test_customer_cannot_login_to_merchant_portal(self):
        c = APIClient()
        resp = c.post(
            "/api/v1/merchant/auth/login/",
            {"email": "cust@test.com", "password": "Password123!"},
            format="json",
        )
        self.assertEqual(resp.status_code, 403)
        self.assertEqual(resp.data["code"], "NOT_MERCHANT_STAFF")

    def test_merchant_orders_are_isolated(self):
        resp = self.client_a.get("/api/v1/merchant/orders/")
        self.assertEqual(resp.status_code, 200)
        ids = {o["id"] for o in resp.data}
        self.assertEqual(ids, {self.order_a1.id, self.order_a2_cancelled.id})
        self.assertNotIn(self.order_b1.id, ids)

        # Direct access to another merchant's order must 404
        other = self.client_a.get(f"/api/v1/merchant/orders/{self.order_b1.id}/")
        self.assertEqual(other.status_code, 404)

    def test_valid_order_status_transitions_and_history_logging(self):
        url = f"/api/v1/merchant/orders/{self.order_a1.id}/status/"
        for next_status in ["confirmed", "preparing", "ready", "out_for_delivery", "delivered"]:
            r = self.client_a.patch(url, {"status": next_status}, format="json")
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.data["status"], next_status)

        self.order_a1.refresh_from_db()
        # COD order marked paid on delivery
        self.assertEqual(self.order_a1.payment_status, Order.PaymentStatus.PAID)
        # 1 initial + 5 transitions = 6 history entries
        self.assertEqual(self.order_a1.status_history.count(), 6)

        # Cannot move back from delivered to placed
        bad = self.client_a.patch(url, {"status": "placed"}, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(bad.data["code"], "INVALID_STATUS_TRANSITION")

    def test_cannot_update_other_merchants_order_status(self):
        resp = self.client_a.patch(
            f"/api/v1/merchant/orders/{self.order_b1.id}/status/",
            {"status": "confirmed"},
            format="json",
        )
        self.assertEqual(resp.status_code, 404)

    def test_merchant_product_crud_and_isolation(self):
        # Create product with variant
        create_resp = self.client_a.post(
            "/api/v1/merchant/products/",
            {
                "name": "Wheat Flour",
                "description": "Fresh chakki atta",
                "category": self.category.id,
                "is_active": True,
                "variants": [
                    {
                        "name": "5 kg",
                        "sku": "A-ATTA-5",
                        "price": "220.00",
                        "initial_stock": 15,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(create_resp.status_code, 201)
        pid = create_resp.data["id"]
        self.assertEqual(create_resp.data["variants"][0]["quantity_available"], 15)

        # Cannot read/edit/delete Merchant B's product
        self.assertEqual(
            self.client_a.get(f"/api/v1/merchant/products/{self.product_b.id}/").status_code,
            404,
        )
        self.assertEqual(
            self.client_a.delete(f"/api/v1/merchant/products/{self.product_b.id}/").status_code,
            404,
        )

        # Delete own product
        self.assertEqual(
            self.client_a.delete(f"/api/v1/merchant/products/{pid}/").status_code, 204
        )

    def test_inventory_update_and_isolation(self):
        resp = self.client_a.patch(
            f"/api/v1/merchant/inventory/{self.variant_a.id}/",
            {"quantity_available": 42, "is_in_stock": False},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["quantity_available"], 42)
        self.assertFalse(resp.data["is_in_stock"])

        # Cannot update Merchant B's variant inventory
        other = self.client_a.patch(
            f"/api/v1/merchant/inventory/{self.variant_b.id}/",
            {"quantity_available": 0},
            format="json",
        )
        self.assertEqual(other.status_code, 404)

    def test_dashboard_aggregation_excludes_cancelled_revenue(self):
        resp = self.client_a.get("/api/v1/merchant/dashboard/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["merchant_name"], "Store A")
        self.assertEqual(resp.data["today_orders_count"], 2)
        self.assertEqual(resp.data["pending_orders_count"], 1)
        # Only order_a1 (200.00) counts; order_a2_cancelled (500.00) is excluded
        self.assertEqual(resp.data["total_revenue"], "200.00")
        self.assertEqual(resp.data["product_count"], 1)
