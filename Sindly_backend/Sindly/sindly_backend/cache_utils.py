"""
Tiny read-through cache with namespace versioning.

Invalidation strategy: every cached payload key embeds its namespace's
version number. Changing the underlying data (model post_save / post_delete
signals) calls `invalidate(namespace)`, which bumps the version so all old
keys are orphaned at once (no key scanning, works on Redis and locmem).
Orphans simply expire via their TTL. Bulk `QuerySet.update()` calls bypass
signals, so call `invalidate()` manually after those.
"""
import json

from django.core.cache import cache
from rest_framework.utils.encoders import JSONEncoder

_VERSION_KEY = "ns-version:{ns}"


def _version(namespace: str) -> int:
    return cache.get(_VERSION_KEY.format(ns=namespace)) or 1


def invalidate(namespace: str) -> None:
    cache.set(_VERSION_KEY.format(ns=namespace), _version(namespace) + 1, None)


def cached(namespace: str, suffix: str, ttl: int, producer):
    key = f"{namespace}:v{_version(namespace)}:{suffix}"
    hit = cache.get(key)
    if hit is not None:
        return hit
    value = producer()
    cache.set(key, value, ttl)
    return value


def plain(data):
    """DRF ReturnList/ReturnDict -> plain JSON-safe structure (safe to pickle into Redis)."""
    return json.loads(json.dumps(data, cls=JSONEncoder))
