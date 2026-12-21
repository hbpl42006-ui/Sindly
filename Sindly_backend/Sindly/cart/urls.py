from django.urls import path

from .views import (
    CartItemDetailView,
    CartItemListView,
    CartMergeView,
    CartReplaceStoreView,
    CartView,
)

urlpatterns = [
    path("cart/", CartView.as_view(), name="cart-detail"),
    path("cart/items/", CartItemListView.as_view(), name="cart-item-list"),
    path(
        "cart/items/<int:item_id>/",
        CartItemDetailView.as_view(),
        name="cart-item-detail",
    ),
    path(
        "cart/replace-store/",
        CartReplaceStoreView.as_view(),
        name="cart-replace-store",
    ),
    path(
        "cart/merge/",
        CartMergeView.as_view(),
        name="cart-merge",
    ),
]
