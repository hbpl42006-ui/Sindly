from accounts.models import GuestIdentity, TimeStampedModel
from catalog.models import ProductVariant
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from merchants.models import Merchant


class Cart(TimeStampedModel):
    """
    One cart per owner (authenticated user OR guest identity, never
    both — enforced below). Holds at most one merchant's items at a
    time per the MVP cart policy (documentation sections 1.4, 5.2).
    """

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        CONVERTED = "converted", "Converted to order"
        ABANDONED = "abandoned", "Abandoned"

    owner_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="carts",
        null=True,
        blank=True,
    )
    owner_guest = models.ForeignKey(
        GuestIdentity,
        on_delete=models.CASCADE,
        related_name="carts",
        null=True,
        blank=True,
    )
    merchant = models.ForeignKey(
        Merchant,
        on_delete=models.PROTECT,
        related_name="carts",
        null=True,
        blank=True,
        help_text="Set once the first item is added; cleared when the cart empties.",
    )
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.ACTIVE
    )

    class Meta:
        constraints = [
            # A cart belongs to exactly one kind of owner.
            models.CheckConstraint(
                condition=(
                    models.Q(owner_user__isnull=False, owner_guest__isnull=True)
                    | models.Q(owner_user__isnull=True, owner_guest__isnull=False)
                ),
                name="cart_has_exactly_one_owner",
            ),
            # Only one active cart per owner at a time.
            models.UniqueConstraint(
                fields=["owner_user"],
                condition=models.Q(status="active", owner_user__isnull=False),
                name="unique_active_cart_per_user",
            ),
            models.UniqueConstraint(
                fields=["owner_guest"],
                condition=models.Q(status="active", owner_guest__isnull=False),
                name="unique_active_cart_per_guest",
            ),
        ]

    def __str__(self):
        owner = self.owner_user_id or self.owner_guest_id
        return f"Cart<{self.id}> owner={owner} merchant={self.merchant_id}"

    @property
    def is_empty(self) -> bool:
        return not self.items.exists()


class CartItem(TimeStampedModel):
    """
    One line item in a cart. Unique per (cart, variant) so repeated
    adds aggregate quantity instead of creating duplicate rows
    (documentation section 7.4).
    """

    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name="items")
    variant = models.ForeignKey(
        ProductVariant, on_delete=models.PROTECT, related_name="cart_items"
    )
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    # Price snapshot at the moment of add/update — the cart response
    # always re-reads ProductVariant.price as the authoritative value,
    # but keeping the price the user *saw* lets us flag drift politely
    # instead of silently changing totals underneath them.
    unit_price_snapshot = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["cart", "variant"], name="unique_variant_per_cart"
            )
        ]
        indexes = [models.Index(fields=["cart"])]

    def __str__(self):
        return f"{self.quantity} x {self.variant} (cart {self.cart_id})"

    @property
    def line_total(self):
        return self.variant.price * self.quantity
