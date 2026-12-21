from math import atan2, cos, radians, sin, sqrt

from accounts.models import TimeStampedModel
from django.db import models


class ServiceZone(TimeStampedModel):
    """
    A serviceable geography (documentation section 1.4 / 8.1).

    Supports both pincode-list matching and Haversine radius matching
    around an optional center point so address validation works with
    or without geocoded coordinates.
    """

    name = models.CharField(max_length=120, unique=True)
    city = models.CharField(max_length=120, blank=True)
    is_active = models.BooleanField(default=True)
    pincodes = models.JSONField(
        default=list,
        blank=True,
        help_text="List of serviceable pincode strings (e.g. ['226001', '226010']).",
    )
    center_latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    center_longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    radius_km = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True
    )

    def __str__(self):
        return self.name

    def distance_km_from(self, latitude: float, longitude: float):
        """Return Haversine distance from zone center in km, or None if unset."""
        if (
            self.center_latitude is None
            or self.center_longitude is None
            or self.radius_km is None
        ):
            return None
        earth_radius_km = 6371.0
        lat1 = radians(float(self.center_latitude))
        lon1 = radians(float(self.center_longitude))
        lat2 = radians(float(latitude))
        lon2 = radians(float(longitude))
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
        c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return earth_radius_km * c

    def contains_point(self, latitude: float, longitude: float) -> bool:
        distance = self.distance_km_from(latitude, longitude)
        if distance is None:
            return False
        return distance <= float(self.radius_km)

    def contains_pincode(self, pincode: str) -> bool:
        normalized = str(pincode or "").strip()
        if not normalized or not self.pincodes:
            return False
        return normalized in {str(p).strip() for p in self.pincodes}

    @classmethod
    def find_matching_zone(cls, pincode=None, latitude=None, longitude=None):
        """
        Return the first active ServiceZone covering the given pincode
        and/or lat/lng coordinates, or None if unserviceable.

        If coordinates are supplied, radius matching is checked first.
        If no radius match is found (or coordinates are omitted), the
        pincode list is checked.
        """
        active_zones = list(cls.objects.filter(is_active=True).order_by("id"))
        has_coords = latitude is not None and longitude is not None

        if has_coords:
            for zone in active_zones:
                if zone.contains_point(latitude, longitude):
                    return zone

        if pincode:
            for zone in active_zones:
                if zone.contains_pincode(pincode):
                    return zone

        return None


class Merchant(TimeStampedModel):
    """A local store/merchant selling catalog items (documentation 8.1)."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending approval"
        ACTIVE = "active", "Active"
        SUSPENDED = "suspended", "Suspended"
        CLOSED = "closed", "Closed"

    name = models.CharField(max_length=180)
    slug = models.SlugField(max_length=200, unique=True)
    description = models.TextField(blank=True)
    image_url = models.URLField(blank=True)
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.ACTIVE
    )
    zone = models.ForeignKey(
        ServiceZone,
        on_delete=models.PROTECT,
        related_name="merchants",
        null=True,
        blank=True,
    )
    address_line = models.CharField(max_length=255, blank=True)
    latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    # Opening/closing time kept simple for MVP; a full per-weekday
    # MerchantOperatingHours model is a documented future entity (8.2).
    opens_at = models.TimeField(null=True, blank=True)
    closes_at = models.TimeField(null=True, blank=True)

    class Meta:
        ordering = ["name"]
        indexes = [models.Index(fields=["status"], name="merchant_status_idx")]

    def __str__(self):
        return self.name

    @property
    def is_active(self) -> bool:
        return self.status == self.Status.ACTIVE
