import re

from django.core.exceptions import ValidationError


def normalize_phone_number(raw: str) -> str:
    """
    Normalize a phone number to E.164-like format.

    - 10-digit numbers (default Indian mobile format) become +91XXXXXXXXXX.
    - 12-digit numbers starting with 91 become +91XXXXXXXXXX.
    - Numbers starting with '+' keep their country code after stripping
      spaces/hyphens/parentheses.
    """
    cleaned = re.sub(r"[\s\-()]", "", str(raw or "").strip())
    if not cleaned:
        raise ValidationError("Phone number is required.")

    if cleaned.startswith("+"):
        digits = cleaned[1:]
        if not digits.isdigit() or not (10 <= len(digits) <= 15):
            raise ValidationError("Enter a valid phone number.")
        return f"+{digits}"

    if not cleaned.isdigit():
        raise ValidationError("Enter a valid phone number.")

    if len(cleaned) == 10:
        return f"+91{cleaned}"
    if len(cleaned) == 12 and cleaned.startswith("91"):
        return f"+{cleaned}"
    if 11 <= len(cleaned) <= 15:
        return f"+{cleaned}"

    raise ValidationError("Enter a valid 10-digit phone number.")


def normalize_pincode(raw: str) -> str:
    cleaned = str(raw or "").strip()
    if not re.fullmatch(r"\d{6}", cleaned):
        raise ValidationError("Enter a valid 6-digit pincode.")
    return cleaned
