from datetime import timedelta
from unittest.mock import patch

from catalog.models import Category, Product, ProductVariant
from django.test import TestCase, override_settings
from django.utils import timezone
from inventory.models import Inventory
from merchants.models import Merchant, ServiceZone
from rest_framework.test import APIClient

from .models import CustomerAddress, CustomerProfile, PhoneOTP


@override_settings(OTP_RESEND_COOLDOWN_SECONDS=0, OTP_LOG_TO_CONSOLE=False)
class AuthOtpAndProfileTests(TestCase):
    """Covers phone OTP request/verify, JWT issuance, rate limit, and /auth/me/."""

    def setUp(self):
        self.client = APIClient()
        self.phone = "9876543210"
        self.normalized = "+919876543210"

    def _request_and_get_otp(self, phone=None):
        target = phone or self.phone
        with patch("accounts.views._generate_otp", return_value="123456"):
            resp = self.client.post(
                "/api/v1/auth/otp/request/", {"phone_number": target}, format="json"
            )
        return resp, "123456"

    def test_otp_request_and_verify_creates_new_user_and_returns_jwt(self):
        req_resp, otp = self._request_and_get_otp()
        self.assertEqual(req_resp.status_code, 200)
        self.assertEqual(req_resp.data["phone_number"], self.normalized)
        # Raw OTP must never be leaked in the JSON response or stored plaintext in DB
        self.assertNotIn("otp", req_resp.data)
        record = PhoneOTP.objects.get(phone_number=self.normalized)
        self.assertNotEqual(record.code_hash, otp)

        ver_resp = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": self.phone, "otp": otp},
            format="json",
        )
        self.assertEqual(ver_resp.status_code, 200)
        self.assertTrue(ver_resp.data["is_new_user"])
        self.assertIn("access", ver_resp.data)
        self.assertIn("refresh", ver_resp.data)
        self.assertEqual(ver_resp.data["user"]["phone_number"], self.normalized)
        self.assertTrue(ver_resp.data["user"]["phone_verified"])
        self.assertEqual(CustomerProfile.objects.count(), 1)

    def test_otp_verify_existing_user_returns_is_new_user_false(self):
        _, otp1 = self._request_and_get_otp()
        first = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": self.phone, "otp": otp1},
            format="json",
        )
        user_id = first.data["user"]["id"]

        _, otp2 = self._request_and_get_otp("+91 98765-43210")
        second = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": "+91 98765 43210", "otp": otp2},
            format="json",
        )
        self.assertEqual(second.status_code, 200)
        self.assertFalse(second.data["is_new_user"])
        self.assertEqual(second.data["user"]["id"], user_id)

    def test_invalid_otp_rejected_and_increments_attempts(self):
        self._request_and_get_otp()
        resp = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": self.phone, "otp": "000000"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "OTP_INVALID")
        self.assertEqual(resp.data["attempts_remaining"], 4)
        self.assertEqual(PhoneOTP.objects.first().attempts, 1)

    def test_expired_otp_rejected(self):
        _, otp = self._request_and_get_otp()
        PhoneOTP.objects.update(expires_at=timezone.now() - timedelta(minutes=1))
        resp = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": self.phone, "otp": otp},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "OTP_EXPIRED")

    def test_consumed_otp_cannot_be_reused(self):
        _, otp = self._request_and_get_otp()
        resp1 = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": self.phone, "otp": otp},
            format="json",
        )
        self.assertEqual(resp1.status_code, 200)
        resp2 = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": self.phone, "otp": otp},
            format="json",
        )
        self.assertEqual(resp2.status_code, 400)
        self.assertEqual(resp2.data["code"], "OTP_NOT_FOUND")

    @override_settings(OTP_MAX_ATTEMPTS=2)
    def test_max_attempts_locks_otp(self):
        _, otp = self._request_and_get_otp()
        for _ in range(2):
            self.client.post(
                "/api/v1/auth/otp/verify/",
                {"phone_number": self.phone, "otp": "999999"},
                format="json",
            )
        resp = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": self.phone, "otp": otp},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "OTP_MAX_ATTEMPTS")

    @override_settings(OTP_RESEND_COOLDOWN_SECONDS=30)
    def test_otp_request_rate_limited_within_cooldown(self):
        first = self.client.post(
            "/api/v1/auth/otp/request/", {"phone_number": self.phone}, format="json"
        )
        self.assertEqual(first.status_code, 200)
        second = self.client.post(
            "/api/v1/auth/otp/request/", {"phone_number": self.phone}, format="json"
        )
        self.assertEqual(second.status_code, 429)
        self.assertEqual(second.data["code"], "OTP_RATE_LIMITED")

    def test_invalid_phone_number_rejected(self):
        resp = self.client.post(
            "/api/v1/auth/otp/request/", {"phone_number": "abc123"}, format="json"
        )
        self.assertEqual(resp.status_code, 400)

    def test_me_endpoint_requires_auth_and_updates_profile(self):
        unauth = self.client.get("/api/v1/auth/me/")
        self.assertEqual(unauth.status_code, 401)

        _, otp = self._request_and_get_otp()
        ver = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": self.phone, "otp": otp},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {ver.data['access']}")

        patch_resp = self.client.patch(
            "/api/v1/auth/me/",
            {
                "first_name": "Rohan",
                "last_name": "Chauhan",
                "email": "rohan@example.com",
            },
            format="json",
        )
        self.assertEqual(patch_resp.status_code, 200)
        self.assertEqual(patch_resp.data["first_name"], "Rohan")
        self.assertEqual(patch_resp.data["last_name"], "Chauhan")
        self.assertEqual(patch_resp.data["email"], "rohan@example.com")
        self.assertEqual(patch_resp.data["phone_number"], self.normalized)

    def test_otp_verify_reports_guest_cart_presence(self):
        cat = Category.objects.create(name="Grocery", slug="grocery")
        merchant = Merchant.objects.create(name="Store", slug="store")
        product = Product.objects.create(
            merchant=merchant, category=cat, name="Tea", slug="tea"
        )
        variant = ProductVariant.objects.create(
            product=product, name="250g", sku="TEA-250", price="90.00"
        )
        Inventory.objects.create(variant=variant, quantity_available=10)

        cart_resp = self.client.post(
            "/api/v1/cart/items/",
            {"variant_id": variant.id, "quantity": 2},
            format="json",
        )
        guest_id = cart_resp["X-Guest-Id"]

        _, otp = self._request_and_get_otp()
        ver = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": self.phone, "otp": otp},
            format="json",
            HTTP_X_GUEST_ID=guest_id,
        )
        self.assertEqual(ver.status_code, 200)
        self.assertTrue(ver.data["has_guest_cart"])
        self.assertEqual(ver.data["guest_cart_item_count"], 2)


@override_settings(OTP_RESEND_COOLDOWN_SECONDS=0, OTP_LOG_TO_CONSOLE=False)
class AddressAndZoneApiTests(TestCase):
    """Covers address CRUD, default switching, owner isolation, and zone checks."""

    def setUp(self):
        self.client = APIClient()
        self.active_zone = ServiceZone.objects.create(
            name="Lucknow Central",
            city="Lucknow",
            is_active=True,
            pincodes=["226001", "226010"],
            center_latitude="26.846700",
            center_longitude="80.946200",
            radius_km="10.00",
        )
        self.inactive_zone = ServiceZone.objects.create(
            name="Inactive Zone",
            city="Old City",
            is_active=False,
            pincodes=["999001"],
        )
        self.token_a = self._login("9000000001")
        self.token_b = self._login("9000000002")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token_a}")

    def _login(self, phone):
        with patch("accounts.views._generate_otp", return_value="111222"):
            self.client.post(
                "/api/v1/auth/otp/request/", {"phone_number": phone}, format="json"
            )
        resp = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"phone_number": phone, "otp": "111222"},
            format="json",
        )
        return resp.data["access"]

    def _valid_payload(self, **overrides):
        base = {
            "label": "home",
            "address_line": "12 Hazratganj Road",
            "landmark": "Near Metro Gate 2",
            "city": "Lucknow",
            "pincode": "226001",
        }
        base.update(overrides)
        return base

    def test_unauthenticated_access_rejected(self):
        anon = APIClient()
        self.assertEqual(anon.get("/api/v1/addresses/").status_code, 401)
        self.assertEqual(
            anon.post("/api/v1/addresses/", self._valid_payload(), format="json").status_code,
            401,
        )

    def test_create_first_address_auto_sets_default_and_assigns_zone(self):
        resp = self.client.post(
            "/api/v1/addresses/", self._valid_payload(is_default=False), format="json"
        )
        self.assertEqual(resp.status_code, 201)
        self.assertTrue(resp.data["is_default"])
        self.assertEqual(resp.data["zone"], self.active_zone.id)
        self.assertEqual(resp.data["zone_name"], "Lucknow Central")

    def test_address_outside_service_zone_rejected(self):
        resp = self.client.post(
            "/api/v1/addresses/",
            self._valid_payload(pincode="110001"),
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"][0], "ZONE_NOT_SERVICEABLE")

    def test_inactive_zone_pincode_rejected(self):
        resp = self.client.post(
            "/api/v1/addresses/",
            self._valid_payload(pincode="999001"),
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"][0], "ZONE_NOT_SERVICEABLE")

    def test_radius_check_allows_address_with_valid_coordinates(self):
        # Point ~1 km from Lucknow Central center even with an unlisted pincode
        resp = self.client.post(
            "/api/v1/addresses/",
            self._valid_payload(
                pincode="226099",
                latitude="26.850000",
                longitude="80.950000",
            ),
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["zone"], self.active_zone.id)

    def test_radius_check_rejects_far_coordinates_with_unlisted_pincode(self):
        # Delhi coordinates — far outside 10 km Lucknow radius
        resp = self.client.post(
            "/api/v1/addresses/",
            self._valid_payload(
                pincode="110001",
                latitude="28.613900",
                longitude="77.209000",
            ),
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"][0], "ZONE_NOT_SERVICEABLE")

    def test_set_default_switches_default_exclusively(self):
        a1 = self.client.post(
            "/api/v1/addresses/", self._valid_payload(label="home"), format="json"
        ).data
        a2 = self.client.post(
            "/api/v1/addresses/",
            self._valid_payload(label="work", address_line="Tech Park"),
            format="json",
        ).data
        self.assertTrue(a1["is_default"])
        self.assertFalse(a2["is_default"])

        resp = self.client.post(f"/api/v1/addresses/{a2['id']}/set-default/")
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["is_default"])
        self.assertFalse(CustomerAddress.objects.get(pk=a1["id"]).is_default)
        self.assertTrue(CustomerAddress.objects.get(pk=a2["id"]).is_default)

    def test_patch_validates_new_pincode_and_updates_address(self):
        a = self.client.post(
            "/api/v1/addresses/", self._valid_payload(), format="json"
        ).data
        bad = self.client.patch(
            f"/api/v1/addresses/{a['id']}/", {"pincode": "560001"}, format="json"
        )
        self.assertEqual(bad.status_code, 400)

        good = self.client.patch(
            f"/api/v1/addresses/{a['id']}/",
            {"pincode": "226010", "landmark": "Opposite Mall"},
            format="json",
        )
        self.assertEqual(good.status_code, 200)
        self.assertEqual(good.data["pincode"], "226010")
        self.assertEqual(good.data["landmark"], "Opposite Mall")

    def test_delete_default_promotes_remaining_address(self):
        a1 = self.client.post(
            "/api/v1/addresses/", self._valid_payload(label="home"), format="json"
        ).data
        a2 = self.client.post(
            "/api/v1/addresses/",
            self._valid_payload(label="work", address_line="Office"),
            format="json",
        ).data
        del_resp = self.client.delete(f"/api/v1/addresses/{a1['id']}/")
        self.assertEqual(del_resp.status_code, 204)
        self.assertTrue(CustomerAddress.objects.get(pk=a2["id"]).is_default)

    def test_addresses_are_isolated_between_users(self):
        a = self.client.post(
            "/api/v1/addresses/", self._valid_payload(), format="json"
        ).data

        other = APIClient()
        other.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token_b}")
        self.assertEqual(len(other.get("/api/v1/addresses/").data), 0)
        self.assertEqual(other.get(f"/api/v1/addresses/{a['id']}/").status_code, 404)
        self.assertEqual(
            other.delete(f"/api/v1/addresses/{a['id']}/").status_code, 404
        )
        self.assertEqual(
            other.post(f"/api/v1/addresses/{a['id']}/set-default/").status_code, 404
        )

    def test_public_service_zone_check_endpoint(self):
        anon = APIClient()
        ok = anon.get("/api/v1/service-zones/check/?pincode=226001")
        self.assertEqual(ok.status_code, 200)
        self.assertTrue(ok.data["serviceable"])
        self.assertEqual(ok.data["zone"]["name"], "Lucknow Central")

        nope = anon.get("/api/v1/service-zones/check/?pincode=400001")
        self.assertEqual(nope.status_code, 200)
        self.assertFalse(nope.data["serviceable"])
        self.assertIsNone(nope.data["zone"])
