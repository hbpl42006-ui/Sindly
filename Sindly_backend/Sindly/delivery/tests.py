from decimal import Decimal
from unittest.mock import patch

from catalog.models import Category, Product, ProductVariant
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from merchants.models import Merchant, ServiceZone
from orders.models import Order, OrderItem, OrderStatusHistory
from rest_framework.test import APIClient

from .models import DeliveryAssignment, Rider, RiderLocationEvent
from .services import auto_assign_rider

User = get_user_model()


@override_settings(OTP_RESEND_COOLDOWN_SECONDS=0, OTP_LOG_TO_CONSOLE=False)
class DeliveryApiTests(TestCase):
    """Covers rider OTP login, auto-assignment, transitions, order sync, location, and isolation."""

    def setUp(self):
        self.zone = ServiceZone.objects.create(
            name="Lucknow Central", city="Lucknow", is_active=True, pincodes=["226001"]
        )
        self.merchant = Merchant.objects.create(
            name="Chauhan Store",
            slug="chauhan-store",
            zone=self.zone,
            address_line="10 Hazratganj",
        )
        self.cat = Category.objects.create(name="Grocery", slug="grocery")
        self.product = Product.objects.create(
            merchant=self.merchant, category=self.cat, name="Rice", slug="rice"
        )
        self.variant = ProductVariant.objects.create(
            product=self.product, name="1 kg", sku="R-1KG", price="180.00"
        )

        self.customer = User.objects.create_user(username="cust1")
        self.order = Order.objects.create(
            user=self.customer,
            merchant=self.merchant,
            merchant_name_snapshot="Chauhan Store",
            status=Order.Status.READY,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PENDING,
            subtotal=Decimal("180.00"),
            delivery_fee=Decimal("0.00"),
            total_amount=Decimal("180.00"),
            address_line_snapshot="22 Main Rd",
            city_snapshot="Lucknow",
            pincode_snapshot="226001",
        )
        OrderItem.objects.create(
            order=self.order,
            variant=self.variant,
            product_name_snapshot="Rice",
            variant_name_snapshot="1 kg",
            unit_price_snapshot=Decimal("180.00"),
            quantity=1,
            line_total=Decimal("180.00"),
        )
        OrderStatusHistory.objects.create(order=self.order, status=Order.Status.READY)

        # Rider 1 (approved, online, same zone)
        self.user_r1 = User.objects.create_user(username="r1", first_name="Aman")
        self.rider_1 = Rider.objects.create(
            user=self.user_r1,
            phone_number="+919800000001",
            verification_status=Rider.VerificationStatus.APPROVED,
            is_online=True,
            zone=self.zone,
        )
        # Rider 2 (approved, online, same zone)
        self.user_r2 = User.objects.create_user(username="r2", first_name="Ravi")
        self.rider_2 = Rider.objects.create(
            user=self.user_r2,
            phone_number="+919800000002",
            verification_status=Rider.VerificationStatus.APPROVED,
            is_online=True,
            zone=self.zone,
        )

        self.client_r1 = self._rider_login("+919800000001")
        self.client_r2 = self._rider_login("+919800000002")

    def _rider_login(self, phone):
        c = APIClient()
        with patch("accounts.views._generate_otp", return_value="123456"):
            c.post("/api/v1/auth/otp/request/", {"phone_number": phone}, format="json")
        resp = c.post(
            "/api/v1/rider/auth/login/",
            {"phone_number": phone, "otp": "123456"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
        return c

    def test_auto_assign_picks_online_rider_in_zone(self):
        assignment = auto_assign_rider(self.order)
        self.assertIsNotNone(assignment)
        self.assertEqual(assignment.rider, self.rider_1)
        self.assertEqual(assignment.status, DeliveryAssignment.Status.ASSIGNED)

    def test_duty_toggle_updates_is_online(self):
        resp = self.client_r1.patch(
            "/api/v1/rider/status/", {"is_online": False}, format="json"
        )
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(resp.data["is_online"])
        self.rider_1.refresh_from_db()
        self.assertFalse(self.rider_1.is_online)

    def test_assignment_lifecycle_syncs_order_and_marks_cod_paid(self):
        assignment = auto_assign_rider(self.order)
        url = f"/api/v1/rider/assignments/{assignment.id}/"

        # Accept
        r1 = self.client_r1.patch(url, {"status": "accepted"}, format="json")
        self.assertEqual(r1.status_code, 200)
        self.assertEqual(r1.data["status"], "accepted")

        # Picked up -> Order becomes out_for_delivery
        r2 = self.client_r1.patch(url, {"status": "picked_up"}, format="json")
        self.assertEqual(r2.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, Order.Status.OUT_FOR_DELIVERY)

        # Delivered -> Order becomes delivered & COD payment becomes paid
        r3 = self.client_r1.patch(url, {"status": "delivered"}, format="json")
        self.assertEqual(r3.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, Order.Status.DELIVERED)
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.PAID)

        # Completed delivery appears in history
        hist = self.client_r1.get("/api/v1/rider/history/")
        self.assertEqual(hist.status_code, 200)
        self.assertEqual(len(hist.data), 1)
        self.assertEqual(hist.data[0]["id"], assignment.id)

        # Cannot move back to accepted
        bad = self.client_r1.patch(url, {"status": "accepted"}, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(bad.data["code"], "INVALID_ASSIGNMENT_TRANSITION")

    def test_rider_cannot_access_or_modify_other_riders_assignment(self):
        assignment = auto_assign_rider(self.order)
        self.assertEqual(assignment.rider, self.rider_1)

        # Rider 2 sees empty assignments list
        r2_list = self.client_r2.get("/api/v1/rider/assignments/")
        self.assertEqual(len(r2_list.data), 0)

        # Rider 2 cannot mutate Rider 1's assignment
        r2_patch = self.client_r2.patch(
            f"/api/v1/rider/assignments/{assignment.id}/",
            {"status": "accepted"},
            format="json",
        )
        self.assertEqual(r2_patch.status_code, 404)

    def test_location_ping_records_event_and_updates_rider(self):
        assignment = auto_assign_rider(self.order)
        resp = self.client_r1.post(
            "/api/v1/rider/location/",
            {
                "latitude": "26.846700",
                "longitude": "80.946200",
                "assignment_id": assignment.id,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(RiderLocationEvent.objects.count(), 1)
        self.rider_1.refresh_from_db()
        self.assertEqual(str(self.rider_1.last_latitude), "26.846700")

    def test_reject_reassigns_to_other_online_rider(self):
        assignment = auto_assign_rider(self.order)
        self.assertEqual(assignment.rider, self.rider_1)

        resp = self.client_r1.patch(
            f"/api/v1/rider/assignments/{assignment.id}/",
            {"status": "rejected"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        # Should have auto-reassigned to Rider 2
        r2_list = self.client_r2.get("/api/v1/rider/assignments/")
        self.assertEqual(len(r2_list.data), 1)
        self.assertEqual(r2_list.data[0]["order_id"], self.order.id)
