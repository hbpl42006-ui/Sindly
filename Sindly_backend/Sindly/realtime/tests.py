from decimal import Decimal

from asgiref.sync import sync_to_async
from channels.testing import WebsocketCommunicator
from django.contrib.auth import get_user_model
from django.test import TransactionTestCase
from merchants.models import Merchant, ServiceZone
from orders.models import Order
from rest_framework_simplejwt.tokens import RefreshToken
from sindly_backend.asgi import application

from .broadcast import broadcast_order_status, broadcast_rider_location

User = get_user_model()


class RealtimeWebSocketTests(TransactionTestCase):
    """Covers WebSocket auth, order status push, and rider location broadcast."""

    def setUp(self):
        self.zone = ServiceZone.objects.create(
            name="Tamkuhi Raj", city="Kushinagar", is_active=True, pincodes=["274407"]
        )
        self.merchant = Merchant.objects.create(
            name="Test Store", slug="test-store", zone=self.zone
        )
        self.customer = User.objects.create_user(username="ws_cust", password="pw")
        self.other_user = User.objects.create_user(username="ws_other", password="pw")
        self.order = Order.objects.create(
            user=self.customer,
            merchant=self.merchant,
            merchant_name_snapshot="Test Store",
            status=Order.Status.PLACED,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PENDING,
            subtotal=Decimal("100.00"),
            delivery_fee=Decimal("0.00"),
            total_amount=Decimal("100.00"),
            address_line_snapshot="Main Rd",
            city_snapshot="Kushinagar",
            pincode_snapshot="274407",
        )
        self.customer_token = str(RefreshToken.for_user(self.customer).access_token)
        self.other_token = str(RefreshToken.for_user(self.other_user).access_token)

    async def test_unauthorized_connection_rejected(self):
        comm = WebsocketCommunicator(
            application, f"/ws/orders/{self.order.id}/?token={self.other_token}"
        )
        connected, close_code = await comm.connect()
        self.assertFalse(connected)
        self.assertEqual(close_code, 4403)

    async def test_order_status_update_broadcast_received(self):
        comm = WebsocketCommunicator(
            application, f"/ws/orders/{self.order.id}/?token={self.customer_token}"
        )
        connected, _ = await comm.connect()
        self.assertTrue(connected)

        self.order.status = Order.Status.OUT_FOR_DELIVERY
        await sync_to_async(broadcast_order_status)(self.order, note="Picked up")

        msg = await comm.receive_json_from()
        self.assertEqual(msg["type"], "order_status_update")
        self.assertEqual(msg["order_id"], self.order.id)
        self.assertEqual(msg["status"], "out_for_delivery")
        await comm.disconnect()

    async def test_rider_location_broadcast_received_by_customer(self):
        comm = WebsocketCommunicator(
            application, f"/ws/orders/{self.order.id}/?token={self.customer_token}"
        )
        connected, _ = await comm.connect()
        self.assertTrue(connected)

        await sync_to_async(broadcast_rider_location)(
            self.order.id, 26.6975, 84.1394, assignment_id=1
        )
        msg = await comm.receive_json_from()
        self.assertEqual(msg["type"], "rider_location_update")
        self.assertEqual(msg["order_id"], self.order.id)
        self.assertAlmostEqual(msg["lat"], 26.6975, places=4)
        self.assertAlmostEqual(msg["lng"], 84.1394, places=4)
        await comm.disconnect()
