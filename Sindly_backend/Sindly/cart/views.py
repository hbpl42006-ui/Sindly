import uuid

from accounts.authentication import resolve_owner
from accounts.models import GuestIdentity
from catalog.models import ProductVariant
from django.db import transaction
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Cart, CartItem
from .serializers import (
    AddCartItemSerializer,
    CartSerializer,
    MergeCartSerializer,
    UpdateCartItemSerializer,
)


def _get_or_create_active_cart(user, guest):
    """
    Fetch the owner's active cart, creating an empty one if none
    exists yet. Ownership is enforced at this single chokepoint so no
    view can accidentally read or mutate someone else's cart.
    """
    lookup = {"owner_user": user} if user else {"owner_guest": guest}
    cart, _ = Cart.objects.get_or_create(
        status=Cart.Status.ACTIVE, defaults={**lookup}, **lookup
    )
    return cart


def _attach_guest_header(response, guest):
    """So a brand new guest identity survives past this one request."""
    if guest is not None:
        response["X-Guest-Id"] = str(guest.token)
    return response


class CartView(APIView):
    """
    GET    /api/v1/cart/   — current cart (creates an empty one if needed)
    DELETE /api/v1/cart/   — clear the entire cart
    """

    def get(self, request):
        user, guest = resolve_owner(request)
        cart = _get_or_create_active_cart(user, guest)
        data = CartSerializer(cart).data
        return _attach_guest_header(Response(data), guest)

    def delete(self, request):
        user, guest = resolve_owner(request)
        cart = _get_or_create_active_cart(user, guest)
        cart.items.all().delete()
        cart.merchant = None
        cart.save(update_fields=["merchant", "updated_at"])
        data = CartSerializer(cart).data
        return _attach_guest_header(Response(data), guest)


class CartItemListView(APIView):
    """POST /api/v1/cart/items/ — add an item (or bump its quantity)."""

    def post(self, request):
        user, guest = resolve_owner(request)
        serializer = AddCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        variant_id = serializer.validated_data["variant_id"]
        quantity = serializer.validated_data["quantity"]

        try:
            variant = ProductVariant.objects.select_related(
                "product__merchant", "inventory"
            ).get(pk=variant_id)
        except ProductVariant.DoesNotExist:
            raise NotFound({"code": "VARIANT_NOT_FOUND", "message": "No such product variant."})

        if not variant.is_purchasable:
            raise ValidationError(
                {"code": "VARIANT_UNAVAILABLE", "message": "This item is not currently available."}
            )

        with transaction.atomic():
            cart = _get_or_create_active_cart(user, guest)

            # --- single-merchant-per-cart enforcement ---
            if (
                not cart.is_empty
                and cart.merchant_id is not None
                and cart.merchant_id != variant.product.merchant_id
            ):
                return _attach_guest_header(
                    Response(
                        {
                            "code": "CART_STORE_CONFLICT",
                            "message": "Different store selected",
                            "current_merchant_id": cart.merchant_id,
                            "requested_merchant_id": variant.product.merchant_id,
                        },
                        status=status.HTTP_409_CONFLICT,
                    ),
                    guest,
                )

            inventory = getattr(variant, "inventory", None)
            existing_item = cart.items.filter(variant=variant).first()
            prospective_quantity = quantity + (existing_item.quantity if existing_item else 0)
            if inventory is not None and not inventory.has_stock_for(prospective_quantity):
                raise ValidationError(
                    {
                        "code": "INSUFFICIENT_STOCK",
                        "message": "Not enough stock available.",
                        "available": inventory.quantity_available,
                    }
                )

            if existing_item:
                existing_item.quantity = prospective_quantity
                existing_item.unit_price_snapshot = variant.price
                existing_item.save(update_fields=["quantity", "unit_price_snapshot", "updated_at"])
            else:
                CartItem.objects.create(
                    cart=cart,
                    variant=variant,
                    quantity=quantity,
                    unit_price_snapshot=variant.price,
                )

            if cart.merchant_id is None:
                cart.merchant_id = variant.product.merchant_id
                cart.save(update_fields=["merchant", "updated_at"])

        data = CartSerializer(cart).data
        return _attach_guest_header(Response(data, status=status.HTTP_201_CREATED), guest)


class CartItemDetailView(APIView):
    """
    PATCH  /api/v1/cart/items/{id}/ — change quantity
    DELETE /api/v1/cart/items/{id}/ — remove the line item
    """

    def _get_item(self, request, item_id):
        user, guest = resolve_owner(request)
        cart = _get_or_create_active_cart(user, guest)
        try:
            item = cart.items.select_related("variant__inventory").get(pk=item_id)
        except CartItem.DoesNotExist:
            raise NotFound({"code": "CART_ITEM_NOT_FOUND", "message": "No such cart item."})
        return cart, item, guest

    def patch(self, request, item_id):
        cart, item, guest = self._get_item(request, item_id)
        serializer = UpdateCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        quantity = serializer.validated_data["quantity"]

        inventory = getattr(item.variant, "inventory", None)
        if inventory is not None and not inventory.has_stock_for(quantity):
            raise ValidationError(
                {
                    "code": "INSUFFICIENT_STOCK",
                    "message": "Not enough stock available.",
                    "available": inventory.quantity_available,
                }
            )

        item.quantity = quantity
        item.unit_price_snapshot = item.variant.price
        item.save(update_fields=["quantity", "unit_price_snapshot", "updated_at"])
        data = CartSerializer(cart).data
        return _attach_guest_header(Response(data), guest)

    def delete(self, request, item_id):
        cart, item, guest = self._get_item(request, item_id)
        with transaction.atomic():
            item.delete()
            if cart.is_empty:
                cart.merchant = None
                cart.save(update_fields=["merchant", "updated_at"])
        data = CartSerializer(cart).data
        return _attach_guest_header(Response(data), guest)


class CartReplaceStoreView(APIView):
    """
    POST /api/v1/cart/replace-store/

    Atomically clears the current cart and adds the requested item
    from the new merchant, used by the client's "Clear Cart & Add"
    confirmation after a 409 CART_STORE_CONFLICT (documentation
    section 7.4 / 5.2).
    """

    def post(self, request):
        user, guest = resolve_owner(request)
        serializer = AddCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        variant_id = serializer.validated_data["variant_id"]
        quantity = serializer.validated_data["quantity"]

        try:
            variant = ProductVariant.objects.select_related(
                "product__merchant", "inventory"
            ).get(pk=variant_id)
        except ProductVariant.DoesNotExist:
            raise NotFound({"code": "VARIANT_NOT_FOUND", "message": "No such product variant."})

        if not variant.is_purchasable:
            raise ValidationError(
                {"code": "VARIANT_UNAVAILABLE", "message": "This item is not currently available."}
            )

        inventory = getattr(variant, "inventory", None)
        if inventory is not None and not inventory.has_stock_for(quantity):
            raise ValidationError(
                {
                    "code": "INSUFFICIENT_STOCK",
                    "message": "Not enough stock available.",
                    "available": inventory.quantity_available,
                }
            )

        with transaction.atomic():
            cart = _get_or_create_active_cart(user, guest)
            # Validation happens before destructive action; if it had
            # failed above, prior cart contents remain untouched.
            cart.items.all().delete()
            CartItem.objects.create(
                cart=cart,
                variant=variant,
                quantity=quantity,
                unit_price_snapshot=variant.price,
            )
            cart.merchant_id = variant.product.merchant_id
            cart.save(update_fields=["merchant", "updated_at"])

        data = CartSerializer(cart).data
        return _attach_guest_header(Response(data, status=status.HTTP_200_OK), guest)


class CartMergeView(APIView):
    """
    POST /api/v1/cart/merge/

    Merges a guest cart into the authenticated user's active cart after
    OTP login.

    Accepts optional body fields:
      - guest_id (UUID): falls back to the X-Guest-Id header.
      - resolution: "merge" (default) | "keep_user" | "replace_with_guest"

    If both carts hold items from different merchants and resolution is
    "merge", returns HTTP 409 with code CART_MERGE_CONFLICT and leaves
    both carts untouched so the client can ask the user to choose.
    """

    permission_classes = [IsAuthenticated]

    def _summarize_cart(self, cart):
        items = list(cart.items.all())
        return {
            "merchant_id": cart.merchant_id,
            "merchant_name": cart.merchant.name if cart.merchant else "",
            "item_count": len(items),
            "total_quantity": sum(i.quantity for i in items),
        }

    def _abandon_guest_cart(self, guest_cart):
        guest_cart.items.all().delete()
        guest_cart.merchant = None
        guest_cart.status = Cart.Status.ABANDONED
        guest_cart.save(update_fields=["merchant", "status", "updated_at"])

    def _copy_guest_items(self, guest_cart, user_cart, merge_existing=True):
        adjusted = []
        for g_item in guest_cart.items.select_related("variant__inventory").all():
            variant = g_item.variant
            inventory = getattr(variant, "inventory", None)
            existing = (
                user_cart.items.filter(variant=variant).first()
                if merge_existing
                else None
            )

            if not variant.is_purchasable or (
                inventory is not None and inventory.quantity_available <= 0
            ):
                adjusted.append(
                    {
                        "variant_id": variant.id,
                        "product_name": variant.product.name,
                        "reason": "unavailable",
                        "kept_quantity": existing.quantity if existing else 0,
                    }
                )
                continue

            desired = g_item.quantity + (existing.quantity if existing else 0)
            final_qty = desired
            if inventory is not None and not inventory.has_stock_for(desired):
                final_qty = inventory.quantity_available
                adjusted.append(
                    {
                        "variant_id": variant.id,
                        "product_name": variant.product.name,
                        "reason": "stock_limit",
                        "requested_quantity": desired,
                        "kept_quantity": final_qty,
                    }
                )

            if existing:
                existing.quantity = final_qty
                existing.unit_price_snapshot = variant.price
                existing.save(
                    update_fields=["quantity", "unit_price_snapshot", "updated_at"]
                )
            else:
                CartItem.objects.create(
                    cart=user_cart,
                    variant=variant,
                    quantity=final_qty,
                    unit_price_snapshot=variant.price,
                )

        if user_cart.items.exists():
            user_cart.merchant_id = guest_cart.merchant_id
        else:
            user_cart.merchant = None
        user_cart.save(update_fields=["merchant", "updated_at"])
        return adjusted

    def post(self, request):
        serializer = MergeCartSerializer(data=request.data or {})
        serializer.is_valid(raise_exception=True)
        resolution = serializer.validated_data["resolution"]

        guest_uuid = serializer.validated_data.get("guest_id")
        if guest_uuid is None:
            raw_header = request.headers.get("X-Guest-Id")
            if raw_header:
                try:
                    guest_uuid = uuid.UUID(str(raw_header))
                except (ValueError, AttributeError):
                    raise ValidationError({"detail": "Invalid X-Guest-Id header."})

        with transaction.atomic():
            user_cart = _get_or_create_active_cart(request.user, None)

            if guest_uuid is None:
                return Response(
                    {
                        "merged": False,
                        "resolution": resolution,
                        "adjusted_items": [],
                        "cart": CartSerializer(user_cart).data,
                    },
                    status=status.HTTP_200_OK,
                )

            guest = GuestIdentity.objects.filter(token=guest_uuid).first()
            guest_cart = (
                Cart.objects.select_related("merchant")
                .filter(owner_guest=guest, status=Cart.Status.ACTIVE)
                .first()
                if guest
                else None
            )

            if guest_cart is None or guest_cart.is_empty:
                return Response(
                    {
                        "merged": False,
                        "resolution": resolution,
                        "adjusted_items": [],
                        "cart": CartSerializer(user_cart).data,
                    },
                    status=status.HTTP_200_OK,
                )

            if resolution == "keep_user":
                self._abandon_guest_cart(guest_cart)
                return Response(
                    {
                        "merged": False,
                        "resolution": "keep_user",
                        "adjusted_items": [],
                        "cart": CartSerializer(user_cart).data,
                    },
                    status=status.HTTP_200_OK,
                )

            if resolution == "replace_with_guest":
                user_cart.items.all().delete()
                user_cart.merchant = None
                adjusted = self._copy_guest_items(
                    guest_cart, user_cart, merge_existing=False
                )
                self._abandon_guest_cart(guest_cart)
                return Response(
                    {
                        "merged": True,
                        "resolution": "replace_with_guest",
                        "adjusted_items": adjusted,
                        "cart": CartSerializer(user_cart).data,
                    },
                    status=status.HTTP_200_OK,
                )

            # Default: resolution == "merge"
            user_empty = user_cart.is_empty
            if not user_empty and user_cart.merchant_id != guest_cart.merchant_id:
                return Response(
                    {
                        "code": "CART_MERGE_CONFLICT",
                        "message": "Your guest cart has items from a different store than your account cart.",
                        "user_cart": self._summarize_cart(user_cart),
                        "guest_cart": self._summarize_cart(guest_cart),
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            adjusted = self._copy_guest_items(
                guest_cart, user_cart, merge_existing=not user_empty
            )
            self._abandon_guest_cart(guest_cart)

        return Response(
            {
                "merged": True,
                "resolution": "merge",
                "adjusted_items": adjusted,
                "cart": CartSerializer(user_cart).data,
            },
            status=status.HTTP_200_OK,
        )
