from django.test import SimpleTestCase

from .payout import _km, rider_earning


class PayoutTests(SimpleTestCase):
    def test_unknown_distance_pays_base_fee(self):
        self.assertEqual(int(rider_earning(None)), 25)

    def test_scales_with_distance(self):
        self.assertEqual(int(rider_earning(1.0)), 25)
        self.assertEqual(int(rider_earning(4.0)), 25 + 3 * 8)
        self.assertGreater(rider_earning(6), rider_earning(3))

    def test_haversine_about_one_degree(self):
        self.assertAlmostEqual(_km(26, 80, 27, 80), 111.2, delta=0.5)
