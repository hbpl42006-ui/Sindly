from accounts.models import TimeStampedModel
from django.core.validators import MinValueValidator
from django.db import models
from merchants.models import Merchant


class Category(TimeStampedModel):
    """Grouping for product discovery (documentation section 8.1)."""

    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    icon_url = models.URLField(blank=True)
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]
        verbose_name_plural = "categories"

    def __str__(self):
        return self.name


class Product(TimeStampedModel):
    """
    A sellable product belonging to a merchant and (optionally) a
    category. Price lives on ProductVariant, not here — every product
    has at least one variant even if the UI never shows a picker
    (documentation sections 7.2 / 8.1).
    """

    merchant = models.ForeignKey(
        Merchant, on_delete=models.CASCADE, related_name="products"
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        related_name="products",
        null=True,
        blank=True,
    )
    name = models.CharField(max_length=200, db_index=True)
    slug = models.SlugField(max_length=220)
    description = models.TextField(blank=True)
    image_url = models.URLField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["merchant", "slug"], name="unique_product_slug_per_merchant"
            )
        ]
        indexes = [
            models.Index(fields=["merchant", "is_active"]),
            models.Index(fields=["category"]),
            models.Index(fields=["name", "is_active"]),
        ]

    def __str__(self):
        return f"{self.name} ({self.merchant.name})"


class ProductVariant(TimeStampedModel):
    """
    A specific saleable unit/pack/SKU for a product; price and
    inventory are tracked per-variant (documentation section 8.1,
    glossary "Product variant").
    """

    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="variants"
    )
    name = models.CharField(
        max_length=120, help_text="e.g. '500 g', '1 L', 'Large'"
    )
    sku = models.CharField(max_length=64, unique=True)
    price = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(0)]
    )
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "price"]

    def __str__(self):
        return f"{self.product.name} - {self.name}"

    @property
    def is_purchasable(self) -> bool:
        """Active variant on an active product belonging to an active merchant."""
        return (
            self.is_active
            and self.product.is_active
            and self.product.merchant.is_active
        )
