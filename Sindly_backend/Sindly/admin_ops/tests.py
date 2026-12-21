from decimal import Decimal

from accounts.models import CustomerProfile
from catalog.models import Category, Product, ProductVariant
from delivery.models import Rider
from delivery.services import auto_assign_rider
from django.contrib.auth import get_user_model
from django.test import TestCase
from merchants.models import Merchant, ServiceZone
from orders.models import Order, OrderItem, OrderStatusHistory
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from .models import AdminActionLog, PlatformAdmin

User = get_user_model()


class AdminOpsApiTests(TestCase):
    """Covers IsPlatformAdmin RBAC, dashboard aggregates, moderation, and audit log."""

    def setUp(self):
        self.zone = ServiceZone.objects.create(
            name="Lucknow Central", city="Lucknow", is_active=True, pincodes=["226001"]
        )
        self.cat = Category.objects.create(name="Grocery", slug="grocery")
        self.merchant = Merchant.objects.create(
            name="Chauhan Store", slug="chauhan-store", zone=self.zone
        )
        self.product = Product.objects.create(
            merchant=self.merchant,
            category=self.cat,
            name="Basmati Rice",
            slug="basmati-rice",
            is_active=True,
        )
        self.variant = ProductVariant.objects.create(
            product=self.product, name="1 kg", sku="RICE-1", price="180.00"
        )

        # Platform Admin
        self.admin_user = User.objects.create_user(
            username="admin@sindly.test", email="admin@sindly.test", password="Admin@123"
        )
        PlatformAdmin.objects.create(user=self.admin_user, is_platform_admin=True)

        # Non-admin customer
        self.customer = User.objects.create_user(
            username="cust", email="cust@test.com", password="Password123!"
        )
        CustomerProfile.objects.create(
            user=self.customer, phone_number="+919999999999", phone_verified=True
        )

        # Rider (pending initially)
        self.rider_user = User.objects.create_user(username="rider_pending", first_name="Karan")
        self.rider = Rider.objects.create(
            user=self.rider_user,
            phone_number="+919876599999",
            verification_status=Rider.VerificationStatus.PENDING,
            is_online=True,
            zone=self.zone,
        )

        # Orders
        self.order_placed = Order.objects.create(
            user=self.customer,
            merchant=self.merchant,
            merchant_name_snapshot="Chauhan Store",
            status=Order.Status.PLACED,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PENDING,
            subtotal=Decimal("360.00"),
            delivery_fee=Decimal("0.00"),
            total_amount=Decimal("360.00"),
            address_line_snapshot="12 Main Rd",
            city_snapshot="Lucknow",
            pincode_snapshot="226001",
            zone_name_snapshot="Lucknow Central",
        )
        OrderItem.objects.create(
            order=self.order_placed,
            variant=self.variant,
            product_name_snapshot="Basmati Rice",
            variant_name_snapshot="1 kg",
            unit_price_snapshot=Decimal("180.00"),
            quantity=2,
            line_total=Decimal("360.00"),
        )
        OrderStatusHistory.objects.create(order=self.order_placed, status=Order.Status.PLACED)

        self.order_delivered = Order.objects.create(
            user=self.customer,
            merchant=self.merchant,
            merchant_name_snapshot="Chauhan Store",
            status=Order.Status.DELIVERED,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PAID,
            subtotal=Decimal("180.00"),
            delivery_fee=Decimal("0.00"),
            total_amount=Decimal("180.00"),
            address_line_snapshot="12 Main Rd",
            city_snapshot="Lucknow",
            pincode_snapshot="226001",
            zone_name_snapshot="Lucknow Central",
        )

        self.client = APIClient()
        login_resp = self.client.post(
            "/api/v1/admin/login/",
            {"email": "admin@sindly.test", "password": "Admin@123"},
            format="json",
        )
        self.assertEqual(login_resp.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_resp.data['access']}")

    def test_non_admin_user_gets_403(self):
        non_admin = APIClient()
        token = str(RefreshToken.for_user(self.customer).access_token)
        non_admin.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(non_admin.get("/api/v1/admin/dashboard/").status_code, 403)
        self.assertEqual(non_admin.get("/api/v1/admin/merchants/").status_code, 403)
        self.assertEqual(non_admin.get("/api/v1/admin/riders/").status_code, 403)
        self.assertEqual(non_admin.get("/api/v1/admin/orders/").status_code, 403)

    def test_dashboard_aggregates_match_seeded_data(self):
        resp = self.client.get("/api/v1/admin/dashboard/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["total_orders_today"], 2)
        self.assertEqual(resp.data["total_revenue_today"], "540.00")
        self.assertEqual(resp.data["total_active_merchants"], 1)
        self.assertEqual(resp.data["total_active_riders"], 0)  # rider is pending
        self.assertEqual(resp.data["total_registered_customers"], 1)
        self.assertEqual(resp.data["pending_orders_count"], 1)
        self.assertEqual(len(resp.data["top_merchants"]), 1)
        self.assertEqual(resp.data["top_merchants"][0]["revenue_7d"], "540.00")

    def test_suspending_merchant_hides_products_from_customer_catalog(self):
        # Visible before suspension
        before = APIClient().get("/api/v1/products/")
        self.assertEqual(before.data["count"], 1)

        resp = self.client.patch(
            f"/api/v1/admin/merchants/{self.merchant.id}/status/",
            {"status": "suspended", "reason": "Policy review"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["status"], "suspended")

        # Hidden after suspension
        after = APIClient().get("/api/v1/products/")
        self.assertEqual(after.data["count"], 0)

        # Audit log recorded
        log = AdminActionLog.objects.filter(
            action_type="merchant_suspended", target_id=self.merchant.id
        ).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.reason, "Policy review")

    def test_verifying_rider_enables_auto_assignment(self):
        # Pending rider cannot be auto-assigned
        self.assertIsNone(auto_assign_rider(self.order_placed))

        resp = self.client.patch(
            f"/api/v1/admin/riders/{self.rider.id}/verify/",
            {"verification_status": "approved", "reason": "Docs verified"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["verification_status"], "approved")

        assignment = auto_assign_rider(self.order_placed)
        self.assertIsNotNone(assignment)
        self.assertEqual(assignment.rider, self.rider)

        # Audit log recorded
        self.assertTrue(
            AdminActionLog.objects.filter(
                action_type="rider_approved", target_id=self.rider.id
            ).exists()
        )

    def test_cancel_order_allowed_only_for_non_delivered_orders(self):
        # Delivered order cannot be cancelled
        bad = self.client.post(
            f"/api/v1/admin/orders/{self.order_delivered.id}/cancel/",
            {"reason": "Customer requested"},
            format="json",
        )
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(bad.data["code"], "INVALID_CANCEL_STATE")

        # Placed order can be cancelled with reason and audit trail
        ok = self.client.post(
            f"/api/v1/admin/orders/{self.order_placed.id}/cancel/",
            {"reason": "Duplicate order"},
            format="json",
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["status"], "cancelled")
        self.assertTrue(
            AdminActionLog.objects.filter(
                action_type="order_cancelled", target_id=self.order_placed.id
            ).exists()
        )

    def test_category_crud_and_soft_deactivate(self):
        create = self.client.post(
            "/api/v1/admin/categories/",
            {"name": "Bakery", "sort_order": 5, "is_active": True},
            format="json",
        )
        self.assertEqual(create.status_code, 201)
        cid = create.data["id"]

        deact = self.client.delete(f"/api/v1/admin/categories/{cid}/")
        self.assertEqual(deact.status_code, 200)
        self.assertFalse(deact.data["is_active"])
