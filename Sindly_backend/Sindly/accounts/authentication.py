"""
Resolves the "owner" of a request — either a JWT-authenticated Django
User, or a guest identity carried in the X-Guest-Id header.

Per documentation section 11 (Identity and cart ownership): guest IDs
must be unguessable, high entropy, and never logged. We only ever log
the GuestIdentity primary key, never the header value itself.
"""

import uuid

from rest_framework.exceptions import ValidationError

from .models import GuestIdentity


def resolve_owner(request):
    """
    Returns a tuple (user_or_none, guest_identity_or_none).

    Exactly one of the two will be set. If the request is
    unauthenticated and carries no valid X-Guest-Id header, a brand
    new GuestIdentity is minted and its token is returned to the
    client via the response so it can persist it (see CartView).
    """
    user = request.user if request.user and request.user.is_authenticated else None
    if user is not None:
        return user, None

    raw_token = request.headers.get("X-Guest-Id")
    guest = None
    if raw_token:
        try:
            token = uuid.UUID(raw_token)
        except (ValueError, AttributeError):
            raise ValidationError({"detail": "Invalid X-Guest-Id header."})
        guest, _ = GuestIdentity.objects.get_or_create(token=token)
    else:
        guest = GuestIdentity.objects.create()

    return None, guest
