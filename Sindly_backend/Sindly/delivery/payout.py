"""Rider earning for one delivery: base fee + per-km rate on the store -> customer distance."""
import math
from decimal import Decimal

from django.conf import settings


def _km(lat1, lng1, lat2, lng2) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def delivery_distance_km(order):
    """Approximate road distance store -> customer, or None when either pin is missing."""
    m = order.merchant
    vals = (m.latitude, m.longitude, order.latitude_snapshot, order.longitude_snapshot)
    if any(v is None for v in vals):
        return None
    straight = _km(*(float(v) for v in vals))
    return round(straight * settings.RIDER_ROAD_FACTOR, 1)


def rider_earning(distance_km):
    """Whole rupees. Unknown distance -> the base fee (shown as the minimum)."""
    base = settings.RIDER_BASE_FEE
    extra = max(0.0, (distance_km or 0) - 1.0) * settings.RIDER_PER_KM
    return Decimal(str(int(round(base + extra))))
