from django.conf import settings
from rest_framework.throttling import SimpleRateThrottle


class RiderLocationThrottle(SimpleRateThrottle):
    """At most one location ping per RIDER_LOCATION_MIN_INTERVAL_SECONDS (default 3) per rider."""

    scope = "rider_location"

    def get_rate(self):
        return "dynamic"

    def parse_rate(self, rate):
        return 1, int(getattr(settings, "RIDER_LOCATION_MIN_INTERVAL_SECONDS", 3))

    def get_cache_key(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return None
        return self.cache_format % {"scope": self.scope, "ident": request.user.pk}
