from catalog.models import Category, Product, ProductVariant
from django.contrib.auth import get_user_model
from django.test import TestCase
from inventory.models import Inventory
from merchants.models import Merchant, ServiceZone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from .models import RecentSearch

User = get_user_model()


class SearchApiTests(TestCase):
    """Covers text search, filters, sorting, zone filtering, recent & trending searches."""

    def setUp(self):
        self.client = APIClient()
        self.zone_a = ServiceZone.objects.create(
            name="Tamkuhi Raj", city="Kushinagar", is_active=True, pincodes=["274407"]
        )
        self.zone_b = ServiceZone.objects.create(
            name="Padrauna", city="Kushinagar", is_active=True, pincodes=["274304"]
        )

        self.cat_grocery = Category.objects.create(name="Grocery", slug="grocery")
        self.cat_fruits = Category.objects.create(name="Fruits", slug="fruits")

        self.merchant_a = Merchant.objects.create(
            name="Tamkuhi Fresh",
            slug="tamkuhi-fresh",
            description="Daily fruits and rice",
            zone=self.zone_a,
        )
        self.merchant_b = Merchant.objects.create(
            name="Padrauna Mart",
            slug="padrauna-mart",
            description="Grocery essentials",
            zone=self.zone_b,
        )

        self.p_banana = Product.objects.create(
            merchant=self.merchant_a,
            category=self.cat_fruits,
            name="Fresh Banana",
            slug="fresh-banana",
            description="Sweet ripe bananas",
        )
        v_banana = ProductVariant.objects.create(
            product=self.p_banana, name="Dozen", sku="BAN-12", price="48.00"
        )
        Inventory.objects.create(variant=v_banana, quantity_available=10, is_in_stock=True)

        self.p_rice = Product.objects.create(
            merchant=self.merchant_a,
            category=self.cat_grocery,
            name="Basmati Rice",
            slug="basmati-rice",
            description="Long grain premium rice",
        )
        v_rice = ProductVariant.objects.create(
            product=self.p_rice, name="1 kg", sku="RICE-1", price="180.00"
        )
        Inventory.objects.create(variant=v_rice, quantity_available=5, is_in_stock=True)

        self.p_other_zone = Product.objects.create(
            merchant=self.merchant_b,
            category=self.cat_fruits,
            name="Organic Banana",
            slug="organic-banana",
            description="Padrauna special banana",
        )
        v_other = ProductVariant.objects.create(
            product=self.p_other_zone, name="Dozen", sku="OBAN-12", price="80.00"
        )
        Inventory.objects.create(variant=v_other, quantity_available=0, is_in_stock=False)

        self.user = User.objects.create_user(username="u1", password="pw")

    def test_text_search_partial_and_case_insensitive(self):
        resp = self.client.get("/api/v1/search/products/?q=banan")
        self.assertEqual(resp.status_code, 200)
        names = {p["name"] for p in resp.data["results"]}
        self.assertEqual(names, {"Fresh Banana", "Organic Banana"})

    def test_filters_category_price_and_merchant_combine(self):
        resp = self.client.get(
            f"/api/v1/search/products/?q=banana&category={self.cat_fruits.id}&merchant={self.merchant_a.id}&min_price=40&max_price=60"
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["count"], 1)
        self.assertEqual(resp.data["results"][0]["name"], "Fresh Banana")

    def test_sorting_price_asc_and_desc(self):
        asc = self.client.get("/api/v1/search/products/?sort=price_asc")
        prices_asc = [float(p["starting_price"]) for p in asc.data["results"]]
        self.assertEqual(prices_asc, sorted(prices_asc))

        desc = self.client.get("/api/v1/search/products/?sort=price_desc")
        prices_desc = [float(p["starting_price"]) for p in desc.data["results"]]
        self.assertEqual(prices_desc, sorted(prices_desc, reverse=True))

    def test_zone_filtering_excludes_other_zone_products(self):
        resp = self.client.get(
            f"/api/v1/search/products/?q=banana&zone={self.zone_a.id}"
        )
        self.assertEqual(resp.status_code, 200)
        names = [p["name"] for p in resp.data["results"]]
        self.assertEqual(names, ["Fresh Banana"])

    def test_suggestions_returns_names_only(self):
        resp = self.client.get("/api/v1/search/suggestions/?q=ban")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("Fresh Banana", resp.data["suggestions"])

    def test_recent_search_guest_and_max_10_trim(self):
        guest_id = None
        for i in range(12):
            headers = {"HTTP_X_GUEST_ID": guest_id} if guest_id else {}
            r = self.client.get(f"/api/v1/search/products/?q=item{i}", **headers)
            guest_id = r["X-Guest-Id"]

        recent = self.client.get("/api/v1/search/recent/", HTTP_X_GUEST_ID=guest_id)
        self.assertEqual(recent.status_code, 200)
        self.assertEqual(len(recent.data["results"]), 10)
        self.assertEqual(recent.data["results"][0]["query"], "item11")

        # Clear all
        clr = self.client.delete("/api/v1/search/recent/", HTTP_X_GUEST_ID=guest_id)
        self.assertEqual(clr.status_code, 200)
        self.assertEqual(
            len(
                self.client.get("/api/v1/search/recent/", HTTP_X_GUEST_ID=guest_id).data["results"]
            ),
            0,
        )

    def test_recent_search_authenticated_user(self):
        auth = APIClient()
        token = str(RefreshToken.for_user(self.user).access_token)
        auth.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        auth.get("/api/v1/search/products/?q=rice")
        self.assertTrue(RecentSearch.objects.filter(user=self.user, query="rice").exists())

    def test_trending_empty_and_populated(self):
        empty = self.client.get("/api/v1/search/trending/")
        self.assertEqual(empty.status_code, 200)
        self.assertEqual(empty.data["results"], [])

        self.client.get("/api/v1/search/products/?q=banana")
        self.client.get("/api/v1/search/products/?q=Banana")
        self.client.get("/api/v1/search/products/?q=rice")

        pop = self.client.get("/api/v1/search/trending/")
        self.assertEqual(pop.status_code, 200)
        self.assertEqual(pop.data["results"][0]["query"], "banana")
        self.assertEqual(pop.data["results"][0]["count"], 2)
