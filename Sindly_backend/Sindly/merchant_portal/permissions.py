from rest_framework.permissions import BasePermission


class IsMerchantStaff(BasePermission):
    """
    Allows access only to authenticated users with an active
    MerchantStaff profile linked to a merchant.
    """

    message = "Merchant staff access required."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        staff = getattr(user, "merchant_staff", None)
        return bool(staff is not None and staff.is_active)

    def has_object_permission(self, request, view, obj):
        staff = getattr(request.user, "merchant_staff", None)
        if staff is None or not staff.is_active:
            return False
        merchant_id = getattr(obj, "merchant_id", None)
        if merchant_id is not None:
            return merchant_id == staff.merchant_id
        # For Inventory or ProductVariant objects
        variant = getattr(obj, "variant", None)
        if variant is not None:
            return variant.product.merchant_id == staff.merchant_id
        product = getattr(obj, "product", None)
        if product is not None:
            return product.merchant_id == staff.merchant_id
        return False
