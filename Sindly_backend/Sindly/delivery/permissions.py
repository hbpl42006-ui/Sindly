from rest_framework.permissions import BasePermission


class IsApprovedRider(BasePermission):
    """
    Allows access only to authenticated users with an approved Rider profile.
    """

    message = "Approved delivery partner access required."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        rider = getattr(user, "rider_profile", None)
        return bool(rider is not None and rider.is_approved)
