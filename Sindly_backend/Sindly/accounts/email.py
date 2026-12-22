"""
Email delivery for login OTPs (used while SMS delivery is unavailable).

Uses Django's SMTP backend (Gmail by default, see GMAIL_SMTP_USER /
GMAIL_SMTP_APP_PASSWORD). If credentials are missing, or SMTP fails, the code is
printed to the server log when OTP_LOG_TO_CONSOLE is on (same behaviour as the dev
SMS backend), so nothing crashes. With console logging off and no working SMTP, an
EmailDeliveryError is raised so the API answers 503 instead of pretending to send.
"""
import logging
import smtplib

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


class EmailDeliveryError(Exception):
    pass


def _console(email: str, code: str, expiry_minutes: int, reason: str) -> bool:
    if getattr(settings, "OTP_LOG_TO_CONSOLE", False):
        print(
            f"[SINDLY DEV OTP] email={email} code={code} expires_in={expiry_minutes}m ({reason})",
            flush=True,
        )
        return True
    return False


def send_otp_email(email: str, code: str, expiry_minutes: int) -> None:
    uses_smtp = settings.EMAIL_BACKEND.endswith("smtp.EmailBackend")
    if uses_smtp and not (settings.EMAIL_HOST_USER and settings.EMAIL_HOST_PASSWORD):
        logger.warning("Gmail SMTP credentials not set; falling back to console OTP.")
        if _console(email, code, expiry_minutes, "smtp not configured"):
            return
        raise EmailDeliveryError("Email is not configured.")

    try:
        send_mail(
            subject="Your Sindly verification code",
            message=(
                f"Your Sindly verification code is: {code}. Valid for {expiry_minutes} minutes.\n\n"
                "Do not share this code with anyone. If you did not request it, you can ignore this email."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[email],
            fail_silently=False,
        )
    except (smtplib.SMTPException, OSError) as exc:
        logger.error("OTP email delivery failed: %s", exc)
        if _console(email, code, expiry_minutes, "smtp failed"):
            return
        raise EmailDeliveryError(str(exc)) from exc
