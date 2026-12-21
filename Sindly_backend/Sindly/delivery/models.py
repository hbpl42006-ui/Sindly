from accounts.models import TimeStampedModel
from django.conf import settings
from django.db import models
from merchants.models import ServiceZone
from orders.models import Order


class Rider(TimeStampedModel):
    """
    Delivery partner profile linked to a Django User.
    """

    class VehicleType(models.TextChoices):
        BIKE = "bike", "Bike"
        SCOOTER = "scooter", "Scooter"
        BICYCLE = "bicycle", "Bicycle"
        EV = "ev", "Electric Vehicle"

    class VerificationStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="rider_profile",
    )
    phone_number = models.CharField(max_length=20, unique=True, db_index=True)
    vehicle_type = models.CharField(
        max_length=16, choices=VehicleType.choices, default=VehicleType.BIKE
    )
    verification_status = models.CharField(
        max_length=16,
        choices=VerificationStatus.choices,
        default=VerificationStatus.PENDING,
    )
    is_online = models.BooleanField(default=False, db_index=True)
    zone = models.ForeignKey(
        ServiceZone,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="riders",
    )
    last_latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    last_longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    last_location_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Rider<{self.phone_number} online={self.is_online}>"

    @property
    def is_approved(self) -> bool:
        return self.verification_status == self.VerificationStatus.APPROVED


class DeliveryAssignment(TimeStampedModel):
    """
    Links an Order to a Rider with full lifecycle timestamps.
    """

    class Status(models.TextChoices):
        ASSIGNED = "assigned", "Assigned"
        ACCEPTED = "accepted", "Accepted"
        PICKED_UP = "picked_up", "Picked up"
        DELIVERED = "delivered", "Delivered"
        REJECTED = "rejected", "Rejected"
        REASSIGNED = "reassigned", "Reassigned"

    order = models.ForeignKey(
        Order, on_delete=models.CASCADE, related_name="delivery_assignments"
    )
    rider = models.ForeignKey(
        Rider, on_delete=models.CASCADE, related_name="assignments"
    )
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.ASSIGNED, db_index=True
    )
    assigned_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    picked_up_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-assigned_at"]
        indexes = [
            models.Index(fields=["rider", "status"], name="assign_rider_status_idx"),
            models.Index(fields=["delivered_at"], name="assign_delivered_idx"),
        ]

    def __str__(self):
        return f"Assignment<{self.order.order_number} -> {self.rider.phone_number} ({self.status})>"


class RiderLocationEvent(models.Model):
    """Periodic location ping sent by an active rider for polling-based tracking."""

    rider = models.ForeignKey(
        Rider, on_delete=models.CASCADE, related_name="location_events"
    )
    assignment = models.ForeignKey(
        DeliveryAssignment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="location_events",
    )
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    recorded_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-recorded_at"]

    def __str__(self):
        return f"Loc<{self.rider.phone_number} {self.latitude},{self.longitude}>"
