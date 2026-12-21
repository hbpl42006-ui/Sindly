import logging
import uuid

from django.conf import settings
from django.core.cache import cache
from django.db import connection
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)


def _check_database() -> str:
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        cursor.fetchone()
    return "ok"


def _check_cache() -> str:
    if settings.CACHES["default"]["BACKEND"].endswith("DummyCache"):
        return "disabled"
    key = f"health:{uuid.uuid4().hex}"
    cache.set(key, "1", 5)
    if cache.get(key) != "1":
        raise RuntimeError("cache round-trip failed")
    cache.delete(key)
    return "ok"


def _check_redis() -> str:
    if not settings.REDIS_URL:
        return "not_configured"
    import redis

    client = redis.Redis.from_url(settings.REDIS_URL, socket_connect_timeout=2, socket_timeout=2)
    client.ping()
    return "ok"


class HealthCheckView(APIView):
    """
    GET /api/v1/health/ — for load balancers / uptime monitors.
    200 {"status": "ok", ...} when every configured dependency responds,
    503 {"status": "error", ...} otherwise. No auth, no sensitive detail.
    """

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = []

    def get(self, request):
        checks, healthy = {}, True
        for name, fn in (("database", _check_database), ("cache", _check_cache), ("redis", _check_redis)):
            try:
                checks[name] = fn()
            except Exception:
                logger.exception("Health check failed: %s", name)
                checks[name] = "error"
                healthy = False
        return Response(
            {"status": "ok" if healthy else "error", "checks": checks},
            status=200 if healthy else 503,
        )
