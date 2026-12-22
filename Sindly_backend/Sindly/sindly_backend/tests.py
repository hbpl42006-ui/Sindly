import io
from datetime import timedelta
from unittest.mock import MagicMock, patch

from accounts.sms import (
    DevConsoleSMSBackend,
    Msg91SMSBackend,
    SMSDeliveryError,
    get_sms_backend,
)
from analytics.models import Announcement, Coupon
from catalog.models import Category
from django.core.cache import cache
from django.core.management import call_command
from django.db import OperationalError
from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

LOCMEM = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "hardening-tests"}}


@override_settings(CACHES=LOCMEM, OTP_RESEND_COOLDOWN_SECONDS=0, OTP_LOG_TO_CONSOLE=False)
class OTPThrottleTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def _request(self, phone, **extra):
        return self.client.post("/api/v1/auth/otp/request/", {"phone_number": phone}, format="json", **extra)

    def test_fourth_otp_request_for_same_phone_is_rejected(self):
        for _ in range(3):
            self.assertEqual(self._request("9300000001").status_code, 200)
        r = self._request("9300000001")
        self.assertEqual(r.status_code, 429)
        self.assertEqual(r.data["code"], "OTP_RATE_LIMITED")
        self.assertGreater(int(r["Retry-After"]), 0)

    def test_other_phone_not_affected(self):
        for _ in range(3):
            self._request("9300000002")
        self.assertEqual(self._request("9300000003").status_code, 200)

    @override_settings(OTP_IP_RATE_LIMIT=2)
    def test_ip_cap_blocks_spraying_many_numbers(self):
        self.assertEqual(self._request("9300000004").status_code, 200)
        self.assertEqual(self._request("9300000005").status_code, 200)
        self.assertEqual(self._request("9300000006").status_code, 429)

    def test_sms_failure_returns_503_not_500(self):
        with patch("accounts.views.get_sms_backend") as gb:
            gb.return_value.send_otp.side_effect = SMSDeliveryError("down")
            r = self._request("9300000007")
        self.assertEqual(r.status_code, 503)
        self.assertEqual(r.data["code"], "SMS_SEND_FAILED")


class HealthCheckTests(TestCase):
    def test_ok(self):
        r = self.client.get("/api/v1/health/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")
        self.assertEqual(r.json()["checks"]["database"], "ok")

    def test_database_down_returns_503(self):
        broken = MagicMock()
        broken.cursor.side_effect = OperationalError("db down")
        with patch("sindly_backend.health.connection", broken):
            r = self.client.get("/api/v1/health/")
        self.assertEqual(r.status_code, 503)
        self.assertEqual(r.json()["status"], "error")
        self.assertEqual(r.json()["checks"]["database"], "error")

    @override_settings(REDIS_URL="redis://127.0.0.1:1/0")
    def test_redis_unreachable_returns_503(self):
        r = self.client.get("/api/v1/health/")
        self.assertEqual(r.status_code, 503)
        self.assertEqual(r.json()["checks"]["redis"], "error")
        self.assertEqual(r.json()["checks"]["database"], "ok")

    @override_settings(CACHES=LOCMEM)
    def test_cache_check_ok_with_real_cache(self):
        self.assertEqual(self.client.get("/api/v1/health/").json()["checks"]["cache"], "ok")


@override_settings(CACHES=LOCMEM)
class CacheTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_set_get_miss(self):
        self.assertIsNone(cache.get("k"))
        cache.set("k", {"a": 1}, 30)
        self.assertEqual(cache.get("k"), {"a": 1})

    def _stock(self, category, n):
        """A category is only listed to customers once it has an active product."""
        from catalog.models import Product
        from merchants.models import Merchant, ServiceZone

        zone, _ = ServiceZone.objects.get_or_create(name="Z", city="Lucknow", defaults={"pincodes": ["226001"]})
        m, _ = Merchant.objects.get_or_create(slug="m", defaults={"name": "M", "zone": zone})
        Product.objects.create(merchant=m, category=category, name=f"P{n}", slug=f"p{n}")

    def test_categories_served_from_cache_and_invalidated_on_change(self):
        self._stock(Category.objects.create(name="Grocery", slug="grocery"), 1)
        first = self.client.get("/api/v1/categories/").json()
        self.assertEqual(len(first["results"]), 1)

        # Cache hit: a queryset-level insert bypasses signals, so it stays hidden.
        Category.objects.bulk_create([Category(name="Hidden", slug="hidden")])
        self.assertEqual(len(self.client.get("/api/v1/categories/").json()["results"]), 1)

        # A normal save() fires the signal -> version bump -> fresh data.
        self._stock(Category.objects.create(name="Snacks", slug="snacks"), 2)
        self.assertEqual(len(self.client.get("/api/v1/categories/").json()["results"]), 2)

    def test_empty_categories_hidden_from_customers(self):
        Category.objects.create(name="Biryani", slug="biryani")  # no products yet
        self.assertEqual(self.client.get("/api/v1/categories/").json()["results"], [])

    def test_announcements_cached_and_invalidated(self):
        Announcement.objects.create(title="A", message="m")
        self.assertEqual(len(self.client.get("/api/v1/announcements/active/").json()), 1)
        with self.assertNumQueries(0):
            self.client.get("/api/v1/announcements/active/")
        Announcement.objects.create(title="B", message="m")
        self.assertEqual(len(self.client.get("/api/v1/announcements/active/").json()), 2)


class SMSBackendTests(SimpleTestCase):
    @override_settings(SMS_BACKEND="dev")
    def test_default_is_dev_console(self):
        self.assertIsInstance(get_sms_backend(), DevConsoleSMSBackend)

    @override_settings(SMS_BACKEND="msg91", MSG91_AUTH_KEY="", MSG91_TEMPLATE_ID="")
    def test_real_provider_without_keys_falls_back_without_crashing(self):
        with self.assertLogs("accounts.sms", level="WARNING") as logs:
            backend = get_sms_backend()
        self.assertIsInstance(backend, DevConsoleSMSBackend)
        self.assertIn("falling back", logs.output[0])

    @override_settings(SMS_BACKEND="twilio", TWILIO_ACCOUNT_SID="x", TWILIO_AUTH_TOKEN="", TWILIO_FROM_NUMBER="")
    def test_partial_twilio_config_falls_back(self):
        self.assertIsInstance(get_sms_backend(), DevConsoleSMSBackend)

    @override_settings(SMS_BACKEND="no.such.module.Backend")
    def test_unknown_backend_falls_back(self):
        self.assertIsInstance(get_sms_backend(), DevConsoleSMSBackend)

    @override_settings(SMS_BACKEND="msg91", MSG91_AUTH_KEY="k", MSG91_TEMPLATE_ID="t")
    def test_msg91_used_when_configured_and_calls_provider(self):
        backend = get_sms_backend()
        self.assertIsInstance(backend, Msg91SMSBackend)
        with patch("accounts.sms.urllib.request.urlopen") as urlopen:
            backend.send_otp("+919999999999", "123456", 5)
        req = urlopen.call_args[0][0]
        self.assertIn("control.msg91.com", req.full_url)
        self.assertIn("otp=123456", req.full_url)
        self.assertIn("mobile=919999999999", req.full_url)

    @override_settings(SMS_BACKEND="msg91", MSG91_AUTH_KEY="k", MSG91_TEMPLATE_ID="t")
    def test_provider_network_error_becomes_delivery_error(self):
        import urllib.error

        with patch("accounts.sms.urllib.request.urlopen", side_effect=urllib.error.URLError("boom")):
            with self.assertRaises(SMSDeliveryError):
                get_sms_backend().send_otp("+919999999999", "123456", 5)

    @override_settings(OTP_LOG_TO_CONSOLE=True)
    def test_dev_backend_prints_otp(self):
        with patch("builtins.print") as pr:
            DevConsoleSMSBackend().send_otp("+911", "654321", 5)
        self.assertIn("654321", pr.call_args[0][0])


class HousekeepingCommandTests(TestCase):
    def test_deactivates_expired_coupons_only(self):
        old = Coupon.objects.create(code="OLD", discount_value="5", valid_until=timezone.now() - timedelta(days=1))
        live = Coupon.objects.create(code="LIVE", discount_value="5", valid_until=timezone.now() + timedelta(days=1))
        out = io.StringIO()
        call_command("housekeeping", stdout=out)
        old.refresh_from_db()
        live.refresh_from_db()
        self.assertFalse(old.is_active)
        self.assertTrue(live.is_active)
        self.assertIn("coupons_deactivated=1", out.getvalue())
