from accounts.models import TimeStampedModel
from django.conf import settings
from django.db import models
from merchants.models import Merchant


class MerchantStaff(TimeStampedModel):
    """
    Links a Django User to a Merchant with a role so only authorized
    staff can manage that merchant's orders, catalog, and inventory.
    """

    class Role(models.TextChoices):
        OWNER = "owner", "Owner"
        STAFF = "staff", "Staff"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="merchant_staff",
    )
    merchant = models.ForeignKey(
        Merchant,
        on_delete=models.CASCADE,
        related_name="staff_members",
    )
    role = models.CharField(
        max_length=16, choices=Role.choices, default=Role.STAFF
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = "merchant staff"

    def __str__(self):
        return f"{self.user.username} ({self.role}) @ {self.merchant.name}"
