from django.urls import path

from .views import (
    MerchantSearchView,
    ProductSearchView,
    RecentSearchDetailView,
    RecentSearchView,
    SearchSuggestionsView,
    TrendingSearchView,
)

urlpatterns = [
    path("search/products/", ProductSearchView.as_view(), name="search-products"),
    path("search/merchants/", MerchantSearchView.as_view(), name="search-merchants"),
    path("search/suggestions/", SearchSuggestionsView.as_view(), name="search-suggestions"),
    path("search/recent/", RecentSearchView.as_view(), name="search-recent"),
    path("search/recent/<int:pk>/", RecentSearchDetailView.as_view(), name="search-recent-detail"),
    path("search/trending/", TrendingSearchView.as_view(), name="search-trending"),
]
