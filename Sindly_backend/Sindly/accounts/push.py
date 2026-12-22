"""
Push notifications through Expo's push service (works with FCM on Android).

`notify_users` never raises and never blocks the request: the HTTP call runs on a background
thread, and nothing is sent when a user has no registered device.
"""
import json
import logging
import threading
import urllib.request

from django.conf import settings

logger = logging.getLogger(__name__)
EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


def _post(messages):
    try:
        req = urllib.request.Request(
            EXPO_PUSH_URL,
            data=json.dumps(messages).encode(),
            headers={"Content-Type": "application/json", "Accept": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            body = json.loads(resp.read().decode() or "{}")
        # Drop tokens Expo says are dead so we stop sending to uninstalled apps.
        dead = [
            m["to"]
            for m, t in zip(messages, body.get("data", []))
            if t.get("status") == "error" and (t.get("details") or {}).get("error") == "DeviceNotRegistered"
        ]
        if dead:
            from .models import PushDevice

            PushDevice.objects.filter(token__in=dead).delete()
    except Exception:
        logger.warning("Push delivery failed", exc_info=True)


def notify_users(users, title: str, body: str, data: dict | None = None, app: str | None = None):
    if not getattr(settings, "PUSH_ENABLED", True):
        return
    try:
        from .models import PushDevice

        qs = PushDevice.objects.filter(user__in=list(users))
        if app:
            qs = qs.filter(app=app)
        tokens = list(qs.values_list("token", flat=True))
        if not tokens:
            return
        msgs = [
            {"to": t, "title": title, "body": body, "data": data or {}, "sound": "default",
             "channelId": "default", "priority": "high"}
            for t in tokens
        ]
        threading.Thread(target=_post, args=(msgs,), daemon=True).start()
    except Exception:
        logger.warning("Push enqueue failed", exc_info=True)
