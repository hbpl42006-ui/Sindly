from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.utils import timezone


def _send(group_name: str, payload: dict):
    channel_layer = get_channel_layer()
    if channel_layer is None:
        return
    try:
        async_to_sync(channel_layer.group_send)(
            group_name,
            {"type": "realtime_event", "payload": payload},
        )
    except Exception:
        # Never break core HTTP transactions if the channel layer is unavailable.
        pass


def broadcast_order_status(order, note: str = ""):
    payload = {
        "type": "order_status_update",
        "order_id": order.id,
        "order_number": order.order_number,
        "status": order.status,
        "payment_status": order.payment_status,
        "note": note,
        "timestamp": timezone.now().isoformat(),
    }
    _send(f"order_{order.id}", payload)
    _send(f"merchant_{order.merchant_id}", payload)
    _send("admin_dashboard", payload)
    _push_order_status(order)


_CUSTOMER_PUSH = {
    "placed": ("Order placed", "We have received your order {n}."),
    "confirmed": ("Order confirmed", "{m} accepted your order {n}."),
    "preparing": ("Preparing your order", "{m} is packing order {n}."),
    "ready": ("Ready for pickup", "Order {n} is packed and waiting for the rider."),
    "out_for_delivery": ("On the way", "Your order {n} is out for delivery. Track it live in the app."),
    "delivered": ("Delivered", "Order {n} was delivered. Enjoy!"),
    "cancelled": ("Order cancelled", "Order {n} was cancelled."),
}


def _push_order_status(order):
    try:
        from accounts.push import notify_users

        title, body = _CUSTOMER_PUSH.get(order.status, (None, None)) or (None, None)
        if title and order.user_id:
            notify_users([order.user], title,
                         body.format(n=order.order_number, m=order.merchant_name_snapshot),
                         {"type": "order", "order_id": order.id}, app="customer")
    except Exception:
        pass


def broadcast_new_order(order):
    payload = {
        "type": "new_order",
        "order": {
            "id": order.id,
            "order_number": order.order_number,
            "status": order.status,
            "total_amount": str(order.total_amount),
            "merchant_id": order.merchant_id,
            "merchant_name": order.merchant_name_snapshot,
            "timestamp": timezone.now().isoformat(),
        },
    }
    _send(f"merchant_{order.merchant_id}", payload)
    _send("admin_dashboard", payload)
    try:
        from accounts.push import notify_users
        from merchant_portal.models import MerchantStaff

        staff = [s.user for s in MerchantStaff.objects.filter(merchant_id=order.merchant_id, is_active=True).select_related("user")]
        notify_users(staff, "New order", f"Order {order.order_number} · Rs {order.total_amount}",
                     {"type": "new_order", "order_id": order.id}, app="merchant")
    except Exception:
        pass


def broadcast_rider_assignment(assignment):
    payload = {
        "type": "rider_assignment_update",
        "assignment_id": assignment.id,
        "order_id": assignment.order_id,
        "order_number": assignment.order.order_number,
        "status": assignment.status,
        "timestamp": timezone.now().isoformat(),
    }
    _send(f"rider_{assignment.rider_id}", payload)
    _send(f"order_{assignment.order_id}", payload)
    if assignment.status == "assigned":
        try:
            from accounts.push import notify_users

            notify_users([assignment.rider.user], "New delivery request",
                         f"Order {assignment.order.order_number} is waiting for you. Open the app to accept.",
                         {"type": "assignment", "assignment_id": assignment.id}, app="rider")
        except Exception:
            pass


def broadcast_rider_location(order_id: int, lat, lng, assignment_id=None):
    payload = {
        "type": "rider_location_update",
        "order_id": order_id,
        "assignment_id": assignment_id,
        "lat": float(lat),
        "lng": float(lng),
        "timestamp": timezone.now().isoformat(),
    }
    _send(f"order_{order_id}", payload)
