import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone


class TimeStampedModel(models.Model):
    """Abstract base adding created/updated timestamps to every model."""

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class CustomerProfile(TimeStampedModel):
    """
    Extra customer-facing fields on top of Django's built-in User.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="customer_profile",
    )
    phone_number = models.CharField(max_length=20, blank=True, db_index=True)
    phone_verified = models.BooleanField(default=False)
    # Set only by a successful email-OTP verification (lower-cased), never from
    # user-editable profile input, so it can safely identify a customer.
    email = models.EmailField(blank=True, db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["phone_number"],
                condition=~models.Q(phone_number=""),
                name="unique_non_empty_phone_number",
            ),
            models.UniqueConstraint(
                fields=["email"],
                condition=~models.Q(email=""),
                name="unique_non_empty_verified_email",
            ),
        ]

    def __str__(self):
        return f"Profile<{self.user_id}:{self.phone_number}>"


class PhoneOTP(TimeStampedModel):
    """
    Stores a hashed one-time passcode issued for phone-number login/signup.
    The raw OTP code is never persisted in the database.
    """

    phone_number = models.CharField(max_length=20, db_index=True)
    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    max_attempts = models.PositiveSmallIntegerField(default=5)
    consumed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["phone_number", "consumed_at"])]

    def __str__(self):
        return f"OTP<{self.phone_number} expires={self.expires_at}>"

    @property
    def is_expired(self) -> bool:
        return timezone.now() >= self.expires_at

    @property
    def is_consumed(self) -> bool:
        return self.consumed_at is not None


class EmailOTP(TimeStampedModel):
    """
    Hashed one-time passcode issued for email login/signup (used while SMS
    delivery is unavailable). Same lifecycle as PhoneOTP; the raw code is
    never stored.
    """

    email = models.EmailField(db_index=True)
    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    max_attempts = models.PositiveSmallIntegerField(default=5)
    consumed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["email", "consumed_at"])]

    def __str__(self):
        return f"EmailOTP<{self.email} expires={self.expires_at}>"

    @property
    def is_expired(self) -> bool:
        return timezone.now() >= self.expires_at


class CustomerAddress(TimeStampedModel):
    """
    Saved delivery address belonging to an authenticated customer.
    Each user may save multiple addresses with at most one default.
    """

    class Label(models.TextChoices):
        HOME = "home", "Home"
        WORK = "work", "Work"
        OTHER = "other", "Other"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="addresses",
    )
    label = models.CharField(
        max_length=16, choices=Label.choices, default=Label.HOME
    )
    address_line = models.CharField(max_length=255)
    landmark = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=120)
    pincode = models.CharField(max_length=10, db_index=True)
    latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    zone = models.ForeignKey(
        "merchants.ServiceZone",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="customer_addresses",
    )
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ["-is_default", "-updated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user"],
                condition=models.Q(is_default=True),
                name="unique_default_address_per_user",
            )
        ]

    def __str__(self):
        return f"{self.get_label_display()} - {self.address_line} ({self.pincode})"


class GuestIdentity(TimeStampedModel):
    """
    Tracks a guest cart credential issued to an unauthenticated device.

    The token itself is never stored in plaintext logs; only this
    opaque UUID is persisted and referenced. See documentation
    section 11 (Identity and cart ownership) — guest IDs must be
    unguessable, high entropy and never used as a public sequence id.
    """

    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    last_seen_at = models.DateTimeField(auto_now=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Guest<{self.token}>"


class PushDevice(TimeStampedModel):
    """An Expo push token for one signed-in user on one device (customer / rider / merchant app)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="push_devices")
    token = models.CharField(max_length=255, unique=True)
    app = models.CharField(max_length=16, default="customer")  # customer | rider | merchant
    platform = models.CharField(max_length=16, blank=True, default="")

    def __str__(self):
        return f"{self.app}:{self.user_id}"
