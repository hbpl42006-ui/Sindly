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
