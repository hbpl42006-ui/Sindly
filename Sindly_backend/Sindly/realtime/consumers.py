import json
from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import AccessToken

User = get_user_model()


def _extract_token(scope) -> str | None:
    query = parse_qs(scope.get("query_string", b"").decode("utf-8"))
    if "token" in query and query["token"]:
        return query["token"][0]
    for name, value in scope.get("headers", []):
        if name == b"authorization":
            decoded = value.decode("utf-8")
            if decoded.lower().startswith("bearer "):
                return decoded.split(" ", 1)[1].strip()
    return None


@database_sync_to_async
def _authenticate_jwt(raw_token: str):
    if not raw_token:
        return None
    try:
        token = AccessToken(raw_token)
        user_id = token.get("user_id")
        return User.objects.filter(pk=user_id).first()
    except Exception:
        return None


@database_sync_to_async
def _user_owns_order(user, order_id: int) -> bool:
    from orders.models import Order

    return Order.objects.filter(pk=order_id, user=user).exists()


@database_sync_to_async
def _get_merchant_id_for_user(user):
    staff = getattr(user, "merchant_staff", None)
    if staff is not None and staff.is_active:
        return staff.merchant_id
    return None


@database_sync_to_async
def _get_rider_id_for_user(user):
    rider = getattr(user, "rider_profile", None)
    if rider is not None and rider.is_approved:
        return rider.id
    return None


@database_sync_to_async
def _is_platform_admin(user) -> bool:
    admin = getattr(user, "platform_admin", None)
    return bool(admin is not None and admin.is_platform_admin and admin.is_active)


class _BaseRealtimeConsumer(AsyncWebsocketConsumer):
    group_name: str | None = None

    async def realtime_event(self, event):
        await self.send(text_data=json.dumps(event["payload"]))

    async def disconnect(self, close_code):
        if self.group_name:
            await self.channel_layer.group_discard(self.group_name, self.channel_name)


class OrderStatusConsumer(_BaseRealtimeConsumer):
    """ws/orders/{order_id}/?token=<JWT>"""

    async def connect(self):
        self.order_id = int(self.scope["url_route"]["kwargs"]["order_id"])
        user = await _authenticate_jwt(_extract_token(self.scope))
        if user is None or not await _user_owns_order(user, self.order_id):
            await self.close(code=4403)
            return

        self.group_name = f"order_{self.order_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()


class MerchantOrdersConsumer(_BaseRealtimeConsumer):
    """ws/merchant/orders/?token=<JWT>"""

    async def connect(self):
        user = await _authenticate_jwt(_extract_token(self.scope))
        merchant_id = await _get_merchant_id_for_user(user) if user else None
        if merchant_id is None:
            await self.close(code=4403)
            return

        self.group_name = f"merchant_{merchant_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()


class RiderAssignmentConsumer(_BaseRealtimeConsumer):
    """ws/rider/assignments/?token=<JWT>"""

    async def connect(self):
        user = await _authenticate_jwt(_extract_token(self.scope))
        rider_id = await _get_rider_id_for_user(user) if user else None
        if rider_id is None:
            await self.close(code=4403)
            return

        self.group_name = f"rider_{rider_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()


class AdminDashboardConsumer(_BaseRealtimeConsumer):
    """ws/admin/dashboard/?token=<JWT>"""

    async def connect(self):
        user = await _authenticate_jwt(_extract_token(self.scope))
        if user is None or not await _is_platform_admin(user):
            await self.close(code=4403)
            return

        self.group_name = "admin_dashboard"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
