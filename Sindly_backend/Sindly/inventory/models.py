from accounts.models import TimeStampedModel
from catalog.models import ProductVariant
from django.core.validators import MinValueValidator
from django.db import models


class Inventory(TimeStampedModel):
    """
    Authoritative stock record for a variant (documentation section
    8.1). The backend is the source of truth for availability — the
    Android/React Native client never decides stock on its own.
    """

    variant = models.OneToOneField(
        ProductVariant, on_delete=models.CASCADE, related_name="inventory"
    )
    quantity_available = models.PositiveIntegerField(
        default=0, validators=[MinValueValidator(0)]
    )
    # A simple on/off switch lets a merchant 86 an item without
    # zeroing out real stock counts (e.g. temporarily out of season).
    is_in_stock = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = "inventory records"

    def __str__(self):
        return f"{self.variant} — {self.quantity_available} available"

    def has_stock_for(self, quantity: int) -> bool:
        return self.is_in_stock and self.quantity_available >= quantity
