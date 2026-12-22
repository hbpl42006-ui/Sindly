from unittest.mock import patch

from rest_framework.test import APIClient

from . import tests as _base


class RiderEmailLoginTests(_base.DeliveryApiTests):
    """Rider login with the OTP emailed to the address on the rider's user account."""

    def _request(self, email):
        c = APIClient()
        with patch("accounts.views._generate_otp", return_value="654321"), patch("accounts.views.send_otp_email"):
            r = c.post("/api/v1/auth/otp/request/", {"email": email}, format="json")
        self.assertEqual(r.status_code, 200)
        return c

    def _login(self, c, email, otp="654321"):
        return c.post("/api/v1/rider/auth/login/", {"email": email, "otp": otp}, format="json")

    def test_approved_rider_logs_in_with_email_otp(self):
        self.rider_1.user.email = "rider1@example.com"
        self.rider_1.user.save()
        c = self._request("Rider1@Example.com")
        r = self._login(c, "rider1@example.com")
        self.assertEqual(r.status_code, 200)
        self.assertIn("access", r.data)

    def test_wrong_otp_rejected(self):
        self.rider_1.user.email = "rider1@example.com"
        self.rider_1.user.save()
        c = self._request("rider1@example.com")
        self.assertEqual(self._login(c, "rider1@example.com", "000000").status_code, 400)

    def test_email_without_rider_account_is_rejected(self):
        c = self._request("nobody@example.com")
        r = self._login(c, "nobody@example.com")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["code"], "RIDER_NOT_FOUND")

    def test_unapproved_rider_is_rejected(self):
        self.rider_1.user.email = "rider1@example.com"
        self.rider_1.user.save()
        self.rider_1.verification_status = "pending"
        self.rider_1.save()
        c = self._request("rider1@example.com")
        r = self._login(c, "rider1@example.com")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["code"], "RIDER_NOT_APPROVED")
