from django.conf import settings
from rest_framework.throttling import SimpleRateThrottle


class _OTPBaseThrottle(SimpleRateThrottle):
    """Limits are read from settings on each request (so they can be tuned/overridden)."""

    limit_setting = ""
    window_setting = ""

    def get_rate(self):
        return "dynamic"

    def parse_rate(self, rate):
        return getattr(settings, self.limit_setting), getattr(settings, self.window_setting)


class OTPPhoneThrottle(_OTPBaseThrottle):
    """Default: max 3 OTP requests per phone number per 5 minutes."""

    scope = "otp_phone"
    limit_setting = "OTP_REQUEST_RATE_LIMIT"
    window_setting = "OTP_REQUEST_RATE_WINDOW_SECONDS"

    def get_cache_key(self, request, view):
        phone = str(request.data.get("phone_number", "")).strip() if hasattr(request.data, "get") else ""
        if not phone:
            return None  # invalid payload: validation error, nothing to throttle by phone
        return self.cache_format % {"scope": self.scope, "ident": phone}


class OTPEmailThrottle(_OTPBaseThrottle):
    """Same limits as the phone throttle (default 3 per 5 minutes), keyed by email address."""

    scope = "otp_email"
    limit_setting = "OTP_REQUEST_RATE_LIMIT"
    window_setting = "OTP_REQUEST_RATE_WINDOW_SECONDS"

    def get_cache_key(self, request, view):
        email = str(request.data.get("email", "")).strip().lower() if hasattr(request.data, "get") else ""
        if not email:
            return None
        return self.cache_format % {"scope": self.scope, "ident": email}


class OTPIPThrottle(_OTPBaseThrottle):
    """Coarse per-IP cap so one client can't spray OTPs across many numbers."""

    scope = "otp_ip"
    limit_setting = "OTP_IP_RATE_LIMIT"
    window_setting = "OTP_IP_RATE_WINDOW_SECONDS"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}
