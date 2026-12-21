from admin_ops.models import PlatformAdmin
from django.contrib.auth import get_user_model
from django.test import TestCase
from merchant_portal.models import MerchantStaff
from merchants.models import Merchant, ServiceZone
from rest_framework.test import APIClient

User = get_user_model()


class AdminMerchantStaffTests(TestCase):
    def setUp(self):
        zone = ServiceZone.objects.create(name="Z", city="C", is_active=True, pincodes=["226001"])
        self.merchant = Merchant.objects.create(name="Shop", slug="shop", zone=zone)
        admin = User.objects.create_user(username="a@t.com", email="a@t.com", password="Admin@12345")
        PlatformAdmin.objects.create(user=admin, is_platform_admin=True)
        self.api = APIClient()
        self.api.force_authenticate(admin)
        self.url = f"/api/v1/admin/merchants/{self.merchant.id}/staff/"

    def test_create_with_generated_password_then_merchant_can_login(self):
        r = self.api.post(self.url, {"email": "Owner@Shop.com", "name": "Ram Kumar"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        pw = r.data["generated_password"]
        self.assertGreaterEqual(len(pw), 12)
        staff = MerchantStaff.objects.get(user__email="owner@shop.com")
        self.assertEqual(staff.merchant, self.merchant)
        login = APIClient().post(
            "/api/v1/merchant/auth/login/", {"email": "owner@shop.com", "password": pw}, format="json"
        )
        self.assertEqual(login.status_code, 200, login.data)

    def test_custom_password_is_validated_and_not_echoed(self):
        weak = self.api.post(self.url, {"email": "x@shop.com", "password": "123"}, format="json")
        self.assertEqual(weak.status_code, 400)
        ok = self.api.post(self.url, {"email": "x@shop.com", "password": "Str0ng-Pass-77"}, format="json")
        self.assertEqual(ok.status_code, 201)
        self.assertNotIn("generated_password", ok.data)
        self.assertNotIn("password", ok.data)

    def test_duplicate_email_rejected(self):
        self.api.post(self.url, {"email": "dup@shop.com"}, format="json")
        self.assertEqual(self.api.post(self.url, {"email": "DUP@shop.com"}, format="json").status_code, 400)

    def test_reset_password_and_permissions(self):
        r = self.api.post(self.url, {"email": "o@shop.com"}, format="json")
        old, sid = r.data["generated_password"], r.data["id"]
        reset = self.api.post(f"{self.url}{sid}/reset-password/")
        self.assertEqual(reset.status_code, 200)
        self.assertNotEqual(reset.data["generated_password"], old)
        bad = APIClient().post("/api/v1/merchant/auth/login/", {"email": "o@shop.com", "password": old}, format="json")
        self.assertEqual(bad.status_code, 401)
        self.assertEqual(APIClient().post(self.url, {"email": "z@shop.com"}, format="json").status_code, 401)
        self.assertEqual(self.api.post("/api/v1/admin/merchants/9999/staff/", {"email": "z@shop.com"}, format="json").status_code, 404)


class AdminMerchantOnboardTests(TestCase):
    def setUp(self):
        self.zone = ServiceZone.objects.create(name="Z", city="C", is_active=True, pincodes=["226001"])
        admin = User.objects.create_user(username="a@t.com", email="a@t.com", password="Admin@12345")
        PlatformAdmin.objects.create(user=admin, is_platform_admin=True)
        self.api = APIClient()
        self.api.force_authenticate(admin)
        self.payload = {"name": "Sharma Kirana", "description": "d", "zone": self.zone.id,
                        "owner_email": "Sharma@Store.com", "owner_name": "Raj Sharma"}

    def test_onboard_creates_merchant_and_owner_with_hashed_password(self):
        r = self.api.post("/api/v1/admin/merchants/create/", self.payload, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        pw = r.data["generated_password"]
        self.assertGreaterEqual(len(pw), 12)
        m = Merchant.objects.get(name="Sharma Kirana")
        staff = MerchantStaff.objects.get(merchant=m)
        self.assertEqual((staff.role, staff.user.email), ("owner", "sharma@store.com"))
        self.assertNotIn(pw, staff.user.password)           # stored hashed, not plaintext
        self.assertTrue(staff.user.password.startswith(("pbkdf2_", "argon2", "bcrypt")))
        login = APIClient().post("/api/v1/merchant/auth/login/",
                                 {"email": "sharma@store.com", "password": pw}, format="json")
        self.assertEqual(login.status_code, 200, login.data)
        self.assertEqual(login.data["staff"]["merchant_name"], "Sharma Kirana")

    def test_atomic_rollback_and_validation(self):
        User.objects.create_user(username="taken@x.com", email="taken@x.com", password="x")
        bad = dict(self.payload, owner_email="taken@x.com")
        self.assertEqual(self.api.post("/api/v1/admin/merchants/create/", bad, format="json").status_code, 400)
        self.assertFalse(Merchant.objects.filter(name="Sharma Kirana").exists())
        no_zone = {k: v for k, v in self.payload.items() if k != "zone"}
        self.assertEqual(self.api.post("/api/v1/admin/merchants/create/", no_zone, format="json").status_code, 400)

    def test_requires_platform_admin_and_slug_unique(self):
        self.assertEqual(APIClient().post("/api/v1/admin/merchants/create/", self.payload, format="json").status_code, 401)
        self.api.post("/api/v1/admin/merchants/create/", self.payload, format="json")
        second = dict(self.payload, owner_email="two@store.com")
        self.assertEqual(self.api.post("/api/v1/admin/merchants/create/", second, format="json").status_code, 201)
        self.assertEqual(Merchant.objects.filter(name="Sharma Kirana").count(), 2)
