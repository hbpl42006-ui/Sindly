import smtplib
from datetime import timedelta
from io import StringIO
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from .models import CustomerProfile, EmailOTP, PhoneOTP

User = get_user_model()
LOCMEM = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "email-otp-tests"}}
REQ, VER = "/api/v1/auth/otp/request/", "/api/v1/auth/otp/verify/"


@override_settings(CACHES=LOCMEM, OTP_RESEND_COOLDOWN_SECONDS=0, OTP_LOG_TO_CONSOLE=False)
class EmailOtpTests(TestCase):
    def setUp(self):
        cache.clear()
        self.api = APIClient()
        self.email = "Shopper@Example.com"
        self.norm = "shopper@example.com"

    def request_otp(self, email=None, code="123456"):
        with patch("accounts.views._generate_otp", return_value=code):
            return self.api.post(REQ, {"email": email or self.email}, format="json")

    def verify(self, otp, email=None):
        return self.api.post(VER, {"email": email or self.email, "otp": otp}, format="json")

    # ---- happy path
    def test_request_sends_email_and_stores_only_a_hash(self):
        r = self.request_otp()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["email"], self.norm)
        self.assertNotIn("otp", r.data)
        self.assertEqual(len(mail.outbox), 1)
        msg = mail.outbox[0]
        self.assertEqual(msg.to, [self.norm])
        self.assertIn("Your Sindly verification code is: 123456. Valid for 5 minutes.", msg.body)
        rec = EmailOTP.objects.get(email=self.norm)
        self.assertNotEqual(rec.code_hash, "123456")

    def test_verify_creates_customer_and_returns_jwt(self):
        self.request_otp()
        r = self.verify("123456", email="SHOPPER@example.com")  # case-insensitive
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["is_new_user"])
        self.assertIn("access", r.data)
        self.assertIn("refresh", r.data)
        self.assertEqual(r.data["user"]["email"], self.norm)
        self.assertTrue(r.data["user"]["email_verified"])
        self.assertEqual(CustomerProfile.objects.get().email, self.norm)
        # the JWT really authenticates /auth/me/
        self.api.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        self.assertEqual(self.api.get("/api/v1/auth/me/").data["email"], self.norm)

    def test_second_login_returns_same_user(self):
        self.request_otp()
        first = self.verify("123456")
        self.request_otp(code="654321")
        second = self.verify("654321")
        self.assertFalse(second.data["is_new_user"])
        self.assertEqual(first.data["user"]["id"], second.data["user"]["id"])
        self.assertEqual(CustomerProfile.objects.count(), 1)

    # ---- invalid / expired / reuse / attempts
    def test_wrong_otp_rejected_and_counts_attempts(self):
        self.request_otp()
        r = self.verify("000000")
        self.assertEqual((r.status_code, r.data["code"]), (400, "OTP_INVALID"))
        self.assertEqual(r.data["attempts_remaining"], 4)
        self.assertEqual(EmailOTP.objects.get().attempts, 1)
        self.assertEqual(CustomerProfile.objects.count(), 0)

    def test_expired_otp_rejected(self):
        self.request_otp()
        EmailOTP.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
        r = self.verify("123456")
        self.assertEqual((r.status_code, r.data["code"]), (400, "OTP_EXPIRED"))
        self.assertEqual(CustomerProfile.objects.count(), 0)

    def test_otp_cannot_be_reused(self):
        self.request_otp()
        self.assertEqual(self.verify("123456").status_code, 200)
        r = self.verify("123456")
        self.assertEqual((r.status_code, r.data["code"]), (400, "OTP_NOT_FOUND"))

    def test_max_attempts_locks_the_otp_even_for_the_right_code(self):
        self.request_otp()
        for _ in range(5):
            self.verify("000000")
        r = self.verify("123456")
        self.assertEqual((r.status_code, r.data["code"]), (400, "OTP_MAX_ATTEMPTS"))

    def test_new_request_invalidates_the_previous_otp(self):
        self.request_otp(code="111111")
        self.request_otp(code="222222")
        self.assertEqual(self.verify("111111").data["code"], "OTP_INVALID")
        self.assertEqual(self.verify("222222").status_code, 200)

    def test_verify_without_request(self):
        r = self.verify("123456")
        self.assertEqual((r.status_code, r.data["code"]), (400, "OTP_NOT_FOUND"))

    # ---- input validation
    def test_invalid_email_and_missing_or_both_identifiers(self):
        self.assertEqual(self.api.post(REQ, {"email": "not-an-email"}, format="json").status_code, 400)
        self.assertEqual(self.api.post(REQ, {}, format="json").status_code, 400)
        both = self.api.post(REQ, {"email": self.email, "phone_number": "9876543210"}, format="json")
        self.assertEqual(both.status_code, 400)
        self.assertEqual(len(mail.outbox), 0)

    # ---- rate limiting
    def test_per_email_rate_limit_3_per_window_then_429(self):
        codes = [self.request_otp().status_code for _ in range(3)]
        self.assertEqual(codes, [200, 200, 200])
        r = self.request_otp()
        self.assertEqual(r.status_code, 429)
        self.assertEqual(r.data["code"], "OTP_RATE_LIMITED")
        self.assertIn("Retry-After", r)
        # other addresses are unaffected
        self.assertEqual(self.request_otp(email="other@example.com").status_code, 200)

    @override_settings(OTP_IP_RATE_LIMIT=2, OTP_IP_RATE_WINDOW_SECONDS=3600)
    def test_per_ip_rate_limit_across_many_emails(self):
        statuses = [self.request_otp(email=f"user{i}@example.com").status_code for i in range(3)]
        self.assertEqual(statuses, [200, 200, 429])

    @override_settings(OTP_RESEND_COOLDOWN_SECONDS=30)
    def test_resend_cooldown(self):
        self.assertEqual(self.request_otp().status_code, 200)
        r = self.request_otp()
        self.assertEqual((r.status_code, r.data["code"]), (429, "OTP_RATE_LIMITED"))

    # ---- identity safety
    def test_staff_user_with_same_email_is_not_reachable(self):
        staff = User.objects.create_user(username=self.norm, email=self.norm, password="Pass12345!", is_staff=True)
        self.request_otp()
        r = self.verify("123456")
        self.assertTrue(r.data["is_new_user"])
        self.assertNotEqual(r.data["user"]["id"], staff.id)

    # ---- delivery fallbacks
    @override_settings(EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend", EMAIL_HOST_USER="", EMAIL_HOST_PASSWORD="", OTP_LOG_TO_CONSOLE=True)
    def test_missing_gmail_credentials_fall_back_to_console(self):
        with patch("sys.stdout", new_callable=StringIO) as out:
            r = self.request_otp()
        self.assertEqual(r.status_code, 200)
        self.assertIn("[SINDLY DEV OTP] email=shopper@example.com code=123456", out.getvalue())
        self.assertEqual(self.verify("123456").status_code, 200)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend", EMAIL_HOST_USER="", EMAIL_HOST_PASSWORD="")
    def test_no_credentials_and_no_console_returns_503_not_fake_success(self):
        r = self.request_otp()
        self.assertEqual((r.status_code, r.data["code"]), (503, "EMAIL_SEND_FAILED"))

    @override_settings(OTP_LOG_TO_CONSOLE=True)
    def test_smtp_failure_falls_back_to_console_without_crashing(self):
        with patch("accounts.email.send_mail", side_effect=smtplib.SMTPAuthenticationError(535, b"bad")), \
                patch("sys.stdout", new_callable=StringIO) as out:
            r = self.request_otp()
        self.assertEqual(r.status_code, 200)
        self.assertIn("code=123456", out.getvalue())

    def test_smtp_failure_without_console_returns_503(self):
        with patch("accounts.email.send_mail", side_effect=smtplib.SMTPException("down")):
            r = self.request_otp()
        self.assertEqual((r.status_code, r.data["code"]), (503, "EMAIL_SEND_FAILED"))

    # ---- phone flow untouched
    def test_phone_otp_still_works_when_used(self):
        with patch("accounts.views._generate_otp", return_value="123456"):
            r = self.api.post(REQ, {"phone_number": "9876543210"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(PhoneOTP.objects.count(), 1)
        self.assertEqual(len(mail.outbox), 0)
        v = self.api.post(VER, {"phone_number": "9876543210", "otp": "123456"}, format="json")
        self.assertEqual(v.status_code, 200)
        self.assertTrue(v.data["user"]["phone_verified"])
