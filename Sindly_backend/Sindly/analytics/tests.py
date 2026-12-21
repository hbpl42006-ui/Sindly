from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from accounts.models import CustomerProfile
from admin_ops.models import PlatformAdmin
from catalog.models import Category, Product, ProductVariant
from delivery.models import DeliveryAssignment, Rider
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone
from inventory.models import Inventory
from merchant_portal.models import MerchantStaff
from merchants.models import Merchant, ServiceZone
from orders.models import Order, OrderItem
from rest_framework.test import APIClient

from .models import Announcement, Coupon, CouponUsage, Referral, ReferralCode

User = get_user_model()


class BaseAnalyticsTestCase(TestCase):
    def setUp(self):
        self.zone = ServiceZone.objects.create(
            name="Lucknow Central", city="Lucknow", is_active=True, pincodes=["226001"]
        )
        self.zone2 = ServiceZone.objects.create(
            name="Kanpur", city="Kanpur", is_active=True, pincodes=["208001"]
        )
        self.cat = Category.objects.create(name="Grocery", slug="grocery")
        self.merchant = Merchant.objects.create(name="Chauhan Store", slug="chauhan", zone=self.zone)
        self.other_merchant = Merchant.objects.create(name="Other Store", slug="other", zone=self.zone)
        self.rice = self._product(self.merchant, "Rice", "180.00", "rice")
        self.dal = self._product(self.merchant, "Dal", "100.00", "dal")

        self.staff_user = User.objects.create_user(username="staff", email="s@t.com", password="Pass1234!")
        MerchantStaff.objects.create(user=self.staff_user, merchant=self.merchant, role="owner")
        self.admin_user = User.objects.create_user(username="adm", email="a@t.com", password="Pass1234!")
        PlatformAdmin.objects.create(user=self.admin_user, is_platform_admin=True)

        self.cust = self._customer("9100000001")
        self.cust2 = self._customer("9100000002")

        self.merchant_api = self._client(self.staff_user)
        self.admin_api = self._client(self.admin_user)
        self.cust_api = self._client(self.cust)

    def _client(self, user):
        c = APIClient()
        c.force_authenticate(user)
        return c

    def _customer(self, phone):
        u = User.objects.create_user(username=f"phone_{phone}")
        CustomerProfile.objects.create(user=u, phone_number=phone, phone_verified=True)
        return u

    def _product(self, merchant, name, price, slug):
        p = Product.objects.create(
            merchant=merchant, category=self.cat, name=name, slug=slug, is_active=True
        )
        v = ProductVariant.objects.create(product=p, name="1 unit", sku=slug.upper(), price=price)
        Inventory.objects.create(variant=v, quantity_available=100, is_in_stock=True)
        return v

    def _order(self, user, items, days_ago=0, merchant=None, status=Order.Status.DELIVERED, hour=None):
        """items: list of (variant, qty). Creates an order dated `days_ago`."""
        merchant = merchant or self.merchant
        subtotal = sum((Decimal(str(v.price)) * q for v, q in items), Decimal("0"))
        o = Order.objects.create(
            user=user, merchant=merchant, merchant_name_snapshot=merchant.name, status=status,
            subtotal=subtotal, total_amount=subtotal,
            address_line_snapshot="x", city_snapshot="Lucknow", pincode_snapshot="226001",
        )
        for v, q in items:
            OrderItem.objects.create(
                order=o, variant=v, product_name_snapshot=v.product.name,
                variant_name_snapshot=v.name, unit_price_snapshot=v.price, quantity=q,
                line_total=Decimal(str(v.price)) * q,
            )
        ts = timezone.now() - timedelta(days=days_ago)
        if hour is not None:
            ts = ts.replace(hour=hour, minute=30)
        Order.objects.filter(pk=o.pk).update(created_at=ts)
        return o


class MerchantAnalyticsTests(BaseAnalyticsTestCase):
    def test_sales_trend_aggregates_by_day_and_fills_gaps(self):
        self._order(self.cust, [(self.rice, 1)], days_ago=0)           # 180
        self._order(self.cust, [(self.dal, 2)], days_ago=0)            # 200
        self._order(self.cust, [(self.rice, 1)], days_ago=2)           # 180
        self._order(self.cust, [(self.rice, 5)], days_ago=20)          # outside 7d
        self._order(self.cust, [(self.rice, 9)], days_ago=1, status=Order.Status.CANCELLED)
        self._order(self.cust, [(self.rice, 1)], days_ago=0, merchant=self.other_merchant)

        r = self.merchant_api.get("/api/v1/merchant/analytics/sales-trend/?period=7d")
        self.assertEqual(r.status_code, 200)
        series = r.data["series"]
        self.assertEqual(len(series), 7)
        today = timezone.localdate()
        self.assertEqual(series[-1], {"date": today.isoformat(), "revenue": "380.00", "order_count": 2})
        self.assertEqual(series[-2]["order_count"], 0)  # cancelled ignored
        self.assertEqual(series[-3]["revenue"], "180.00")
        self.assertEqual(r.data["total_revenue"], "560.00")
        # wider window picks up the 20-day-old order
        r30 = self.merchant_api.get("/api/v1/merchant/analytics/sales-trend/?period=30d")
        self.assertEqual(len(r30.data["series"]), 30)
        self.assertEqual(r30.data["total_revenue"], str(Decimal("560.00") + Decimal("900.00")))
        self.assertEqual(self.merchant_api.get("/api/v1/merchant/analytics/sales-trend/?period=5d").status_code, 400)

    def test_sales_trend_requires_merchant_staff(self):
        self.assertEqual(self.cust_api.get("/api/v1/merchant/analytics/sales-trend/").status_code, 403)

    def test_top_products_ordering_by_quantity_and_revenue(self):
        # rice: qty 3, revenue 540; dal: qty 4, revenue 400
        self._order(self.cust, [(self.rice, 3), (self.dal, 4)], days_ago=1)
        self._order(self.cust, [(self.rice, 0 + 1)], days_ago=40)  # outside window; ignored
        by_qty = self.merchant_api.get("/api/v1/merchant/analytics/top-products/?period=7d").data
        self.assertEqual([p["product_name"] for p in by_qty["products"]], ["Dal", "Rice"])
        self.assertEqual(by_qty["products"][0]["quantity_sold"], 4)
        by_rev = self.merchant_api.get(
            "/api/v1/merchant/analytics/top-products/?period=30d&sort=revenue"
        ).data
        self.assertEqual([p["product_name"] for p in by_rev["products"]], ["Rice", "Dal"])
        self.assertEqual(by_rev["products"][0]["revenue"], "540.00")

    def test_customer_insights_and_peak_hours(self):
        self._order(self.cust, [(self.rice, 1)], days_ago=1, hour=19)
        self._order(self.cust, [(self.rice, 1)], days_ago=2, hour=19)
        self._order(self.cust2, [(self.dal, 1)], days_ago=3, hour=9)
        ci = self.merchant_api.get("/api/v1/merchant/analytics/customer-insights/").data
        self.assertEqual(ci["total_customers"], 2)
        self.assertEqual(ci["repeat_customers"], 1)
        self.assertEqual(ci["repeat_customer_percentage"], 50.0)
        self.assertEqual(ci["average_order_value"], "153.33")
        ph = self.merchant_api.get("/api/v1/merchant/analytics/peak-hours/").data
        self.assertEqual(len(ph["by_hour"]), 24)
        self.assertEqual(len(ph["heatmap"]), 7 * 24)
        self.assertEqual(ph["by_hour"][19]["order_count"], 2)
        self.assertEqual(ph["by_hour"][9]["order_count"], 1)


class AdminAnalyticsTests(BaseAnalyticsTestCase):
    def test_platform_leaderboard_riders_retention(self):
        o1 = self._order(self.cust, [(self.rice, 1)], days_ago=0)
        self._order(self.cust2, [(self.dal, 1)], days_ago=0)
        self._order(self.cust, [(self.rice, 2)], days_ago=1, merchant=self.other_merchant)
        trend = self.admin_api.get("/api/v1/admin/analytics/platform-trend/?period=7d").data
        self.assertEqual(trend["series"][-1]["order_count"], 2)
        self.assertEqual(trend["series"][-1]["active_users"], 2)
        self.assertEqual(trend["total_gmv"], "640.00")

        lb = self.admin_api.get("/api/v1/admin/analytics/merchant-leaderboard/?period=7d").data
        self.assertEqual(lb["merchants"][0]["merchant_name"], "Other Store")  # 360 > 280
        lb2 = self.admin_api.get(
            "/api/v1/admin/analytics/merchant-leaderboard/?period=7d&sort=orders"
        ).data
        self.assertEqual(lb2["merchants"][0]["merchant_name"], "Chauhan Store")

        ru = User.objects.create_user(username="rider1", first_name="Karan")
        rider = Rider.objects.create(user=ru, phone_number="+919800000001", verification_status="approved")
        now = timezone.now()
        DeliveryAssignment.objects.create(
            order=o1, rider=rider, status="delivered",
            picked_up_at=now - timedelta(minutes=20), delivered_at=now,
        )
        rp = self.admin_api.get("/api/v1/admin/analytics/rider-performance/?period=7d").data
        self.assertEqual(rp["riders"][0]["delivery_count"], 1)
        self.assertEqual(rp["riders"][0]["avg_delivery_minutes"], 20.0)

        ret = self.admin_api.get("/api/v1/admin/analytics/retention/").data
        self.assertEqual(ret["signups"], 2)
        self.assertEqual(ret["placed_second_order"], 1)  # cust has 2 orders
        self.assertEqual(ret["second_order_rate"], 50.0)

    def test_admin_analytics_forbidden_for_others(self):
        self.assertEqual(self.merchant_api.get("/api/v1/admin/analytics/retention/").status_code, 403)


class CouponTests(BaseAnalyticsTestCase):
    def _coupon(self, **kw):
        data = dict(code="SAVE50", discount_type="flat", discount_value="50.00", min_order_value="100.00")
        data.update(kw)
        return Coupon.objects.create(**data)

    def _validate(self, code="SAVE50", total="200", merchant=None, client=None):
        m = merchant or self.merchant.id
        return (client or self.cust_api).get(
            f"/api/v1/coupons/validate/?code={code}&cart_total={total}&merchant_id={m}"
        )

    def test_valid_flat_and_percentage_with_cap(self):
        self._coupon()
        r = self._validate()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["discount_amount"], "50.00")
        self.assertEqual(r.data["final_total"], "150.00")
        self._coupon(code="PCT20", discount_type="percentage", discount_value="20", max_discount_cap="30.00")
        self.assertEqual(self._validate("PCT20", "500").data["discount_amount"], "30.00")
        self.assertEqual(self._validate("pct20", "100").data["discount_amount"], "20.00")

    def test_rejections(self):
        self._coupon(code="OLD", valid_until=timezone.now() - timedelta(days=1))
        self._coupon(code="FUTURE", valid_from=timezone.now() + timedelta(days=1))
        c = self._coupon(code="LIMIT", total_usage_limit=1)
        CouponUsage.objects.create(coupon=c, user=self.cust2, discount_amount="50")
        self._coupon(code="OFF", is_active=False)
        self._coupon(code="STORE", applicable_merchant=self.other_merchant)
        self._coupon(code="MINLOW", min_order_value="500.00")
        cases = {
            "OLD": "COUPON_EXPIRED", "FUTURE": "COUPON_NOT_STARTED", "LIMIT": "COUPON_EXHAUSTED",
            "OFF": "COUPON_NOT_FOUND", "NOPE": "COUPON_NOT_FOUND", "STORE": "COUPON_MERCHANT_MISMATCH",
            "MINLOW": "MIN_ORDER_NOT_MET",
        }
        for code, expected in cases.items():
            r = self._validate(code)
            self.assertEqual(r.status_code, 400, code)
            self.assertEqual(r.data["code"], expected, code)

    def test_per_user_limit_and_personal_coupon(self):
        c = self._coupon(code="ONCE", usage_limit_per_user=1)
        CouponUsage.objects.create(coupon=c, user=self.cust, discount_amount="50")
        self.assertEqual(self._validate("ONCE").data["code"], "COUPON_USER_LIMIT_REACHED")
        self.assertEqual(self._validate("ONCE", client=self._client(self.cust2)).status_code, 200)
        self._coupon(code="MINE", assigned_user=self.cust2)
        self.assertEqual(self._validate("MINE").status_code, 400)
        self.assertEqual(self._validate("MINE", client=self._client(self.cust2)).status_code, 200)

    def test_admin_and_merchant_create_scope(self):
        payload = {"code": "welcome10", "discount_type": "percentage", "discount_value": "10",
                   "applicable_merchant": self.other_merchant.id}
        r = self.admin_api.post("/api/v1/admin/coupons/", payload, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["code"], "WELCOME10")
        self.assertIsNone(Coupon.objects.get(code="WELCOME10").applicable_merchant)  # forced platform-wide
        r = self.merchant_api.post(
            "/api/v1/merchant/coupons/",
            {"code": "STORE5", "discount_type": "flat", "discount_value": "5",
             "applicable_merchant": self.other_merchant.id},
            format="json",
        )
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(Coupon.objects.get(code="STORE5").applicable_merchant, self.merchant)
        listed = self.merchant_api.get("/api/v1/merchant/coupons/").data
        self.assertEqual([c["code"] for c in listed], ["STORE5"])
        bad = self.admin_api.post(
            "/api/v1/admin/coupons/",
            {"code": "BAD", "discount_type": "percentage", "discount_value": "150"}, format="json",
        )
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.cust_api.post("/api/v1/admin/coupons/", payload, format="json").status_code, 403)
        # DELETE deactivates
        cid = r.data["id"]
        self.assertEqual(self.merchant_api.delete(f"/api/v1/merchant/coupons/{cid}/").status_code, 204)
        self.assertFalse(Coupon.objects.get(pk=cid).is_active)


@override_settings(OTP_RESEND_COOLDOWN_SECONDS=0, OTP_LOG_TO_CONSOLE=False)
class CheckoutCouponTests(BaseAnalyticsTestCase):
    def _login_client(self, user):
        return self._client(user)

    def _prepare_checkout(self, user, qty=2):
        c = self._client(user)
        addr = c.post(
            "/api/v1/addresses/",
            {"label": "home", "address_line": "12 Hazratganj", "city": "Lucknow", "pincode": "226001"},
            format="json",
        ).data
        r = c.post("/api/v1/cart/items/", {"variant_id": self.rice.id, "quantity": qty}, format="json")
        self.assertIn(r.status_code, (200, 201), r.data)
        return c, addr["id"]

    def test_checkout_applies_discount_and_records_usage(self):
        Coupon.objects.create(code="SAVE50", discount_type="flat", discount_value="50", min_order_value="100")
        c, addr = self._prepare_checkout(self.cust, qty=2)  # subtotal 360
        r = c.post("/api/v1/checkout/", {"address_id": addr, "coupon_code": "save50"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["subtotal"], "360.00")
        self.assertEqual(r.data["discount_amount"], "50.00")
        self.assertEqual(r.data["total_amount"], "310.00")
        self.assertEqual(r.data["coupon_code"], "SAVE50")
        self.assertEqual(r.data["payments"][0]["amount"], "310.00")
        usage = CouponUsage.objects.get()
        self.assertEqual((usage.user, usage.order_id, usage.discount_amount), (self.cust, r.data["id"], Decimal("50.00")))

        # same coupon again by the same user is rejected (per-user limit 1) and order isn't created
        c.post("/api/v1/cart/items/", {"variant_id": self.rice.id, "quantity": 1}, format="json")
        before = Order.objects.count()
        r2 = c.post("/api/v1/checkout/", {"address_id": addr, "coupon_code": "SAVE50"}, format="json")
        self.assertEqual(r2.status_code, 400)
        self.assertEqual(r2.data["code"], "COUPON_USER_LIMIT_REACHED")
        self.assertEqual(Order.objects.count(), before)

    def test_checkout_rejects_invalid_coupon_and_without_coupon_unchanged(self):
        Coupon.objects.create(code="BIG", discount_type="flat", discount_value="50", min_order_value="1000")
        c, addr = self._prepare_checkout(self.cust, qty=1)
        r = c.post("/api/v1/checkout/", {"address_id": addr, "coupon_code": "BIG"}, format="json")
        self.assertEqual((r.status_code, r.data["code"]), (400, "MIN_ORDER_NOT_MET"))
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(Inventory.objects.get(variant=self.rice).quantity_available, 100)
        ok = c.post("/api/v1/checkout/", {"address_id": addr}, format="json")  # cart intact
        self.assertEqual(ok.status_code, 201)
        self.assertEqual(ok.data["total_amount"], "180.00")
        self.assertEqual(ok.data["discount_amount"], "0.00")


class ReferralTests(BaseAnalyticsTestCase):
    def _place_and_deliver(self, user):
        o = self._order(user, [(self.rice, 1)], status=Order.Status.PLACED)
        for st in ["confirmed", "preparing", "ready", "out_for_delivery", "delivered"]:
            r = self.merchant_api.patch(
                f"/api/v1/merchant/orders/{o.id}/status/", {"status": st}, format="json"
            )
            self.assertEqual(r.status_code, 200, r.data)
        return o

    def test_referral_code_autogenerated_on_signup_and_my_code(self):
        self.assertTrue(ReferralCode.objects.filter(user=self.cust).exists())
        r = self.cust_api.get("/api/v1/referrals/my-code/")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["code"].startswith("SND"))
        self.assertIn(r.data["code"], r.data["link"])

    def test_apply_validations(self):
        code = ReferralCode.objects.get(user=self.cust).code
        c2 = self._client(self.cust2)
        self.assertEqual(self.cust_api.post("/api/v1/referrals/apply/", {"code": code}, format="json").data["code"], "SELF_REFERRAL")
        self.assertEqual(c2.post("/api/v1/referrals/apply/", {"code": "NOPE"}, format="json").data["code"], "INVALID_REFERRAL_CODE")
        self.assertEqual(c2.post("/api/v1/referrals/apply/", {"code": code}, format="json").status_code, 201)
        again = c2.post("/api/v1/referrals/apply/", {"code": code}, format="json")
        self.assertEqual(again.data["code"], "REFERRAL_ALREADY_APPLIED")
        # user who already ordered can't apply
        c3 = self._client(self._customer("9100000003"))
        self._order(User.objects.get(username="phone_9100000003"), [(self.rice, 1)])
        self.assertEqual(c3.post("/api/v1/referrals/apply/", {"code": code}, format="json").data["code"], "REFERRAL_NOT_ELIGIBLE")

    def test_reward_both_on_first_delivered_order_only_once(self):
        code = ReferralCode.objects.get(user=self.cust).code
        c2 = self._client(self.cust2)
        c2.post("/api/v1/referrals/apply/", {"code": code}, format="json")
        referral = Referral.objects.get()
        self.assertEqual(referral.status, Referral.Status.PENDING)

        self._place_and_deliver(self.cust2)
        referral.refresh_from_db()
        self.assertEqual(referral.status, Referral.Status.COMPLETED)
        self.assertTrue(referral.reward_credited)
        self.assertEqual(Coupon.objects.filter(assigned_user=self.cust).count(), 1)
        self.assertEqual(Coupon.objects.filter(assigned_user=self.cust2).count(), 1)

        # Second delivered order must not reward again; code can't be reused for same user.
        self._place_and_deliver(self.cust2)
        self.assertEqual(Coupon.objects.filter(assigned_user__isnull=False).count(), 2)
        reuse = c2.post("/api/v1/referrals/apply/", {"code": code}, format="json")
        self.assertEqual(reuse.status_code, 400)
        self.assertEqual(Referral.objects.count(), 1)

        # reward coupon is usable only by its owner
        reward = Coupon.objects.get(assigned_user=self.cust2)
        ok = c2.get(f"/api/v1/coupons/validate/?code={reward.code}&cart_total=200&merchant_id={self.merchant.id}")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["discount_amount"], "50.00")
        other = self.cust_api.get(f"/api/v1/coupons/validate/?code={reward.code}&cart_total=200")
        self.assertEqual(other.status_code, 400)  # someone else's personal coupon
        theirs = Coupon.objects.get(assigned_user=self.cust)
        self.assertEqual(c2.get(f"/api/v1/coupons/validate/?code={theirs.code}&cart_total=200").status_code, 400)


class AnnouncementTests(BaseAnalyticsTestCase):
    def test_zone_filter_and_validity(self):
        now = timezone.now()
        mk = Announcement.objects.create
        mk(title="All", message="m")
        mk(title="Lko", message="m", target_audience="specific_zone", zone=self.zone)
        mk(title="Knp", message="m", target_audience="specific_zone", zone=self.zone2)
        mk(title="Expired", message="m", valid_until=now - timedelta(hours=1))
        mk(title="Inactive", message="m", is_active=False)
        mk(title="Future", message="m", valid_from=now + timedelta(hours=1))
        anon = APIClient()

        def titles(url):
            return sorted(a["title"] for a in anon.get(url).data)

        self.assertEqual(titles("/api/v1/announcements/active/"), ["All"])
        self.assertEqual(titles(f"/api/v1/announcements/active/?zone_id={self.zone.id}"), ["All", "Lko"])
        self.assertEqual(titles(f"/api/v1/announcements/active/?zone_id={self.zone2.id}"), ["All", "Knp"])

    def test_admin_crud(self):
        r = self.admin_api.post(
            "/api/v1/admin/announcements/",
            {"title": "Diwali", "message": "Sale!", "target_audience": "specific_zone"}, format="json",
        )
        self.assertEqual(r.status_code, 400)  # zone required
        r = self.admin_api.post(
            "/api/v1/admin/announcements/",
            {"title": "Diwali", "message": "Sale!", "target_audience": "specific_zone", "zone": self.zone.id},
            format="json",
        )
        self.assertEqual(r.status_code, 201, r.data)
        aid = r.data["id"]
        p = self.admin_api.patch(f"/api/v1/admin/announcements/{aid}/", {"is_active": False}, format="json")
        self.assertFalse(p.data["is_active"])
        self.assertEqual(self.admin_api.delete(f"/api/v1/admin/announcements/{aid}/").status_code, 204)
        self.assertEqual(self.cust_api.get("/api/v1/admin/announcements/").status_code, 403)
