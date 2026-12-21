from rest_framework import viewsets

from .models import Category, Product
from .serializers import (
    CategorySerializer,
    ProductDetailSerializer,
    ProductListSerializer,
)


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    """GET /api/v1/categories/"""

    serializer_class = CategorySerializer
    queryset = Category.objects.filter(is_active=True)


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """
    GET /api/v1/products/                 — list (optionally filtered)
    GET /api/v1/products/?merchant=<id>
    GET /api/v1/products/?category=<id>
    GET /api/v1/products/{id}/             — full detail incl. variants
    """

    queryset = (
        Product.objects.filter(is_active=True, merchant__status="active")
        .select_related("merchant", "category")
        .prefetch_related("variants", "variants__inventory")
    )

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ProductDetailSerializer
        return ProductListSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        merchant_id = self.request.query_params.get("merchant")
        category_id = self.request.query_params.get("category")
        if merchant_id:
            qs = qs.filter(merchant_id=merchant_id)
        if category_id:
            qs = qs.filter(category_id=category_id)
        return qs
