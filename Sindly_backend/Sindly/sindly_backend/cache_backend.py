import logging
from functools import wraps

from django.core.cache.backends.redis import RedisCache

logger = logging.getLogger(__name__)


def _fail_soft(default):
    def decorator(fn):
        @wraps(fn)
        def wrapper(self, *args, **kwargs):
            try:
                return fn(self, *args, **kwargs)
            except Exception:  # Redis down must degrade to "cache miss", not a 500
                logger.warning("Redis cache unavailable in %s", fn.__name__, exc_info=True)
                return default() if callable(default) else default

        return wrapper

    return decorator


class ResilientRedisCache(RedisCache):
    """RedisCache that treats connection errors as cache misses (fail-open)."""

    get = _fail_soft(lambda: None)(RedisCache.get)
    set = _fail_soft(None)(RedisCache.set)
    add = _fail_soft(False)(RedisCache.add)
    delete = _fail_soft(False)(RedisCache.delete)
    has_key = _fail_soft(False)(RedisCache.has_key)
    get_many = _fail_soft(dict)(RedisCache.get_many)
    set_many = _fail_soft(list)(RedisCache.set_many)
    incr = _fail_soft(None)(RedisCache.incr)
