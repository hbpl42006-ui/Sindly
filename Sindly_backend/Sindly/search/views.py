from datetime import timedelta
from decimal import Decimal, InvalidOperation

from accounts.authentication import resolve_owner
from catalog.models import Category, Product
from catalog.serializers import ProductListSerializer
from django.db.models import Count, Min, Q
from django.utils import timezone
from merchants.models import Merchant
from merchants.serializers import MerchantSerializer
from django.conf import settings
from sindly_backend.cache_utils import cached
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import RecentSearch, SearchLog

MAX_RECENT_SEARCHES = 10


class SearchPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


def _record_search(request, raw_query: str):
    """Logs a successful search query in RecentSearch (max 10) and SearchLog."""
    query = str(raw_query or "").strip()
    if not query:
        return None
    normalized = query.lower()

    user, guest = resolve_owner(request)
    lookup = {"user": user} if user else {"guest": guest}
    existing = RecentSearch.objects.filter(query__iexact=query, **lookup).first()
    if existing:
        existing.query = query
        existing.save(update_fields=["query", "updated_at"])
    else:
        RecentSearch.objects.create(query=query, **lookup)

    # Auto-trim to MAX_RECENT_SEARCHES per owner
    keep_ids = list(
        RecentSearch.objects.filter(**lookup)
        .order_by("-updated_at", "-id")
        .values_list("id", flat=True)[:MAX_RECENT_SEARCHES]
    )
    RecentSearch.objects.filter(**lookup).exclude(id__in=keep_ids).delete()

    SearchLog.objects.create(query=query, normalized_query=normalized)
    return guest


def _attach_guest_header(response, guest):
    if guest is not None:
        response["X-Guest-Id"] = str(guest.token)
    return response


class ProductSearchView(APIView):
    """
    GET /api/v1/search/products/?q=...&category=&merchant=&min_price=&max_price=&sort=&in_stock_only=&zone=
    """

    permission_classes = [AllowAny]

    def get(self, request):
        q = request.query_params.get("q", "").strip()
        zone_id = request.query_params.get("zone")
        category_id = request.query_params.get("category")
        merchant_id = request.query_params.get("merchant")
        min_price = request.query_params.get("min_price")
        max_price = request.query_params.get("max_price")
        in_stock_only = request.query_params.get("in_stock_only", "").lower() in (
            "1",
            "true",
            "yes",
        )
        sort = request.query_params.get("sort", "relevance").lower()

        qs = (
            Product.objects.filter(is_active=True, merchant__status=Merchant.Status.ACTIVE)
            .select_related("merchant", "category")
            .prefetch_related("variants", "variants__inventory")
            .annotate(
                min_variant_price=Min(
                    "variants__price", filter=Q(variants__is_active=True)
                )
            )
        )

        if zone_id:
            qs = qs.filter(merchant__zone_id=zone_id, merchant__zone__is_active=True)
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(description__icontains=q))
        if category_id:
            qs = qs.filter(category_id=category_id)
        if merchant_id:
            qs = qs.filter(merchant_id=merchant_id)

        if min_price:
            try:
                qs = qs.filter(min_variant_price__gte=Decimal(min_price))
            except InvalidOperation:
                pass
        if max_price:
            try:
                qs = qs.filter(min_variant_price__lte=Decimal(max_price))
            except InvalidOperation:
                pass

        if in_stock_only:
            qs = qs.filter(
                variants__is_active=True,
                variants__inventory__is_in_stock=True,
                variants__inventory__quantity_available__gt=0,
            ).distinct()

        if sort == "price_asc":
            qs = qs.order_by("min_variant_price", "name")
        elif sort == "price_desc":
            qs = qs.order_by("-min_variant_price", "name")
        else:
            qs = qs.order_by("name")

        guest = None
        if q:
            guest = _record_search(request, q)

        paginator = SearchPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        serializer = ProductListSerializer(page, many=True)
        resp = paginator.get_paginated_response(serializer.data)
        return _attach_guest_header(resp, guest)


class MerchantSearchView(APIView):
    """GET /api/v1/search/merchants/?q=...&zone="""

    permission_classes = [AllowAny]

    def get(self, request):
        q = request.query_params.get("q", "").strip()
        zone_id = request.query_params.get("zone")

        qs = Merchant.objects.filter(status=Merchant.Status.ACTIVE).select_related("zone")
        if zone_id:
            qs = qs.filter(zone_id=zone_id, zone__is_active=True)
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(description__icontains=q))
        qs = qs.order_by("name")

        guest = None
        if q:
            guest = _record_search(request, q)

        paginator = SearchPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        resp = paginator.get_paginated_response(MerchantSerializer(page, many=True).data)
        return _attach_guest_header(resp, guest)


class SearchSuggestionsView(APIView):
    """GET /api/v1/search/suggestions/?q=... — lightweight top 8 suggestions."""

    permission_classes = [AllowAny]

    def get(self, request):
        q = request.query_params.get("q", "").strip()
        if not q:
            return Response({"suggestions": []})

        zone_id = request.query_params.get("zone")
        prod_qs = Product.objects.filter(
            is_active=True,
            merchant__status=Merchant.Status.ACTIVE,
            name__icontains=q,
        )
        if zone_id:
            prod_qs = prod_qs.filter(merchant__zone_id=zone_id)

        product_names = list(prod_qs.values_list("name", flat=True).distinct()[:6])
        category_names = list(
            Category.objects.filter(is_active=True, name__icontains=q)
            .values_list("name", flat=True)
            .distinct()[:4]
        )

        combined = []
        seen = set()
        for name in product_names + category_names:
            key = name.lower()
            if key not in seen:
                seen.add(key)
                combined.append(name)
            if len(combined) >= 8:
                break

        return Response({"suggestions": combined})


class RecentSearchView(APIView):
    """
    GET    /api/v1/search/recent/ — list recent searches (max 10)
    DELETE /api/v1/search/recent/ — clear all recent searches
    """

    permission_classes = [AllowAny]

    def get(self, request):
        user, guest = resolve_owner(request)
        lookup = {"user": user} if user else {"guest": guest}
        items = list(
            RecentSearch.objects.filter(**lookup)
            .order_by("-updated_at", "-id")
            .values("id", "query", "updated_at")[:MAX_RECENT_SEARCHES]
        )
        return _attach_guest_header(Response({"results": items}), guest)

    def delete(self, request):
        user, guest = resolve_owner(request)
        lookup = {"user": user} if user else {"guest": guest}
        RecentSearch.objects.filter(**lookup).delete()
        return _attach_guest_header(Response({"cleared": True}), guest)


class RecentSearchDetailView(APIView):
    """DELETE /api/v1/search/recent/{id}/ — delete one recent search item."""

    permission_classes = [AllowAny]

    def delete(self, request, pk):
        user, guest = resolve_owner(request)
        lookup = {"user": user} if user else {"guest": guest}
        deleted, _ = RecentSearch.objects.filter(pk=pk, **lookup).delete()
        if not deleted:
            return Response(
                {"detail": "Recent search not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return _attach_guest_header(Response(status=status.HTTP_204_NO_CONTENT), guest)


class TrendingSearchView(APIView):
    """GET /api/v1/search/trending/ — top 10 terms over last 7 days."""

    permission_classes = [AllowAny]

    def get(self, request):
        # Derived data: short TTL only (no invalidation; a 2-minute lag is fine).
        def compute():
            seven_days_ago = timezone.now() - timedelta(days=7)
            rows = (
                SearchLog.objects.filter(searched_at__gte=seven_days_ago)
                .values("normalized_query")
                .annotate(count=Count("id"))
                .order_by("-count", "normalized_query")[:10]
            )
            return {
                "results": [
                    {"query": r["normalized_query"], "count": r["count"]} for r in rows
                ]
            }

        return Response(cached("trending", "top10", settings.CACHE_TTL_TRENDING, compute))
