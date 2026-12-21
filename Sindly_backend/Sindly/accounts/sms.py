"""
Pluggable SMS delivery for OTPs.

Select with the SMS_BACKEND setting/env: "dev" (default), "msg91", "twilio",
or a dotted path to your own SMSBackend subclass. A real provider whose
credentials are missing falls back to the dev console backend (with a
warning) instead of crashing, so switching to production is an .env change.
"""
import base64
import json
import logging
import urllib.error
import urllib.parse
import urllib.request
from abc import ABC, abstractmethod

from django.conf import settings
from django.utils.module_loading import import_string

logger = logging.getLogger(__name__)
HTTP_TIMEOUT_SECONDS = 8


class SMSDeliveryError(Exception):
    """Raised when the provider rejects or cannot be reached."""


class SMSBackend(ABC):
    @abstractmethod
    def send_otp(self, phone_number: str, code: str, expiry_minutes: int) -> None:
        """Deliver the OTP or raise SMSDeliveryError."""


class DevConsoleSMSBackend(SMSBackend):
    """Prints the OTP to stdout when OTP_LOG_TO_CONSOLE is on (development)."""

    def send_otp(self, phone_number, code, expiry_minutes):
        if getattr(settings, "OTP_LOG_TO_CONSOLE", False):
            print(
                f"[SINDLY DEV OTP] phone={phone_number} code={code} expires_in={expiry_minutes}m",
                flush=True,
            )


def _http(request: urllib.request.Request) -> None:
    try:
        with urllib.request.urlopen(request, timeout=HTTP_TIMEOUT_SECONDS) as resp:  # noqa: S310
            resp.read()
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise SMSDeliveryError(f"SMS provider request failed: {exc}") from exc


class Msg91SMSBackend(SMSBackend):
    """MSG91 OTP API v5 (needs an approved DLT template that uses ##OTP##)."""

    required = ("MSG91_AUTH_KEY", "MSG91_TEMPLATE_ID")

    def send_otp(self, phone_number, code, expiry_minutes):
        query = urllib.parse.urlencode(
            {
                "template_id": settings.MSG91_TEMPLATE_ID,
                "mobile": phone_number.lstrip("+"),
                "authkey": settings.MSG91_AUTH_KEY,
                "otp": code,
                "otp_expiry": expiry_minutes,
            }
        )
        _http(
            urllib.request.Request(
                f"https://control.msg91.com/api/v5/otp?{query}",
                data=b"{}",
                headers={"Content-Type": "application/json"},
                method="POST",
            )
        )


class TwilioSMSBackend(SMSBackend):
    required = ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER")

    def send_otp(self, phone_number, code, expiry_minutes):
        sid, token = settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN
        body = urllib.parse.urlencode(
            {
                "To": phone_number if phone_number.startswith("+") else f"+{phone_number}",
                "From": settings.TWILIO_FROM_NUMBER,
                "Body": f"Your Sindly OTP is {code}. It expires in {expiry_minutes} minutes.",
            }
        ).encode()
        auth = base64.b64encode(f"{sid}:{token}".encode()).decode()
        _http(
            urllib.request.Request(
                f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
                data=body,
                headers={"Authorization": f"Basic {auth}"},
                method="POST",
            )
        )


_BUILTIN = {"dev": DevConsoleSMSBackend, "msg91": Msg91SMSBackend, "twilio": TwilioSMSBackend}


def get_sms_backend() -> SMSBackend:
    name = (getattr(settings, "SMS_BACKEND", "dev") or "dev").strip()
    try:
        cls = _BUILTIN.get(name.lower()) or import_string(name)
    except ImportError:
        logger.warning("Unknown SMS_BACKEND %r; using dev console backend.", name)
        return DevConsoleSMSBackend()

    missing = [k for k in getattr(cls, "required", ()) if not getattr(settings, k, "")]
    if missing:
        logger.warning(
            "SMS_BACKEND=%s but %s not set; falling back to dev console backend.",
            name,
            ", ".join(missing),
        )
        return DevConsoleSMSBackend()
    if cls is DevConsoleSMSBackend and not settings.DEBUG:
        logger.warning("Dev SMS backend active with DEBUG=false: users will NOT receive OTPs.")
    return cls()
