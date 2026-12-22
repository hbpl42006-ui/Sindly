from unittest.mock import patch

from django.core.cache import cache
from django.test import override_settings
from orders.models import Order
from rest_framework.test import APIClient

from .models import DeliveryAssignment
from .services import auto_assign_rider
from . import tests as _base


class LiveTrackingTests(_base.DeliveryApiTests):
    """Live rider tracking: location authorization, throttling, broadcast and order payload."""

    def _ping(self, client, **extra):
        body = {"latitude": "26.846700", "longitude": "80.946200", **extra}
        return client.post("/api/v1/rider/location/", body, format="json")

    def test_location_ping_without_assignment_id_uses_the_single_active_delivery(self):
        assignment = auto_assign_rider(self.order)
        with patch("realtime.broadcast.broadcast_rider_location") as bc:
            r = self._ping(self.client_r1)
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["assignment_id"], assignment.id)
        bc.assert_called_once()
        self.assertEqual(bc.call_args.kwargs["order_id"], self.order.id)

    def test_other_riders_assignment_is_rejected(self):
        assignment = auto_assign_rider(self.order)  # belongs to rider 1
        r = self._ping(self.client_r2, assignment_id=assignment.id)
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["code"], "INVALID_ASSIGNMENT")

    def test_finished_assignment_is_rejected(self):
        assignment = auto_assign_rider(self.order)
        DeliveryAssignment.objects.filter(pk=assignment.pk).update(status="delivered")
        r = self._ping(self.client_r1, assignment_id=assignment.id)
        self.assertEqual(r.status_code, 403)

    def test_ping_without_any_active_delivery_is_stored_but_not_broadcast(self):
        with patch("realtime.broadcast.broadcast_rider_location") as bc:
            r = self._ping(self.client_r1)
        self.assertEqual(r.status_code, 201)
        self.assertIsNone(r.data["assignment_id"])
        bc.assert_not_called()

    def test_customer_and_anonymous_cannot_post_location(self):
        self.assertIn(self._ping(APIClient()).status_code, (401, 403))
        c = APIClient()
        c.force_authenticate(self.customer)
        self.assertEqual(self._ping(c).status_code, 403)

    @override_settings(
        CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "trk"}},
        RIDER_LOCATION_MIN_INTERVAL_SECONDS=3,
    )
    def test_one_ping_per_three_seconds_per_rider(self):
        cache.clear()
        auto_assign_rider(self.order)
        self.assertEqual(self._ping(self.client_r1).status_code, 201)
        second = self._ping(self.client_r1)
        self.assertEqual(second.status_code, 429)
        self.assertIn("Retry-After", second)
        # a different rider is not affected by rider 1's limit
        self.assertEqual(self._ping(self.client_r2).status_code, 201)
        cache.clear()

    def test_order_detail_exposes_store_and_rider_location_only_when_out_for_delivery(self):
        self.merchant.latitude = "26.850000"
        self.merchant.longitude = "80.940000"
        self.merchant.save()
        assignment = auto_assign_rider(self.order)
        self._ping(self.client_r1, assignment_id=assignment.id)
        cust = APIClient()
        cust.force_authenticate(self.customer)

        d = cust.get(f"/api/v1/orders/{self.order.id}/").data
        self.assertEqual(d["store_latitude"], 26.85)
        self.assertEqual(d["store_longitude"], 80.94)
        self.assertIsNone(d["rider_location"])  # still READY

        DeliveryAssignment.objects.filter(pk=assignment.pk).update(status="picked_up")
        Order.objects.filter(pk=self.order.pk).update(status=Order.Status.OUT_FOR_DELIVERY)
        d = cust.get(f"/api/v1/orders/{self.order.id}/").data
        self.assertEqual(d["rider_location"]["lat"], 26.8467)
        self.assertEqual(d["rider_location"]["lng"], 80.9462)

    def test_store_location_falls_back_to_zone_center(self):
        self.zone.center_latitude = "26.800000"
        self.zone.center_longitude = "80.900000"
        self.zone.save()
        cust = APIClient()
        cust.force_authenticate(self.customer)
        d = cust.get(f"/api/v1/orders/{self.order.id}/").data
        self.assertEqual(d["store_latitude"], 26.8)
