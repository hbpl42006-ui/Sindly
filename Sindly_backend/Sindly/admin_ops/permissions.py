from rest_framework.permissions import BasePermission


class IsPlatformAdmin(BasePermission):
    """
    Allows access strictly to active PlatformAdmin users.
    Merchant staff, riders, and regular customers are denied (403).
    """

    message = "Platform admin access required."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        profile = getattr(user, "platform_admin", None)
        return bool(profile is not None and profile.is_platform_admin and profile.is_active)
