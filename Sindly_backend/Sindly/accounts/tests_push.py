from unittest.mock import patch

from django.contrib.auth import get_user_model
from rest_framework.test import APIClient, APITestCase

from .models import PushDevice

User = get_user_model()
TOKEN = "ExponentPushToken[abcdefghijklmnopqrstuv]"


class PushRegisterTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("pu", "pu@example.com", "x")
        self.c = APIClient()
        self.c.force_authenticate(self.user)

    def test_requires_auth(self):
        self.assertEqual(APIClient().post("/api/v1/push/register/", {"token": TOKEN}, format="json").status_code, 401)

    def test_register_and_reassign_token(self):
        r = self.c.post("/api/v1/push/register/", {"token": TOKEN, "app": "rider"}, format="json")
        self.assertEqual(r.status_code, 200)
        other = User.objects.create_user("pu2", "p2@example.com", "x")
        c2 = APIClient(); c2.force_authenticate(other)
        c2.post("/api/v1/push/register/", {"token": TOKEN, "app": "customer"}, format="json")
        self.assertEqual(PushDevice.objects.get(token=TOKEN).user, other)  # one device, one owner

    def test_rejects_garbage_token(self):
        self.assertEqual(self.c.post("/api/v1/push/register/", {"token": "nope"}, format="json").status_code, 400)

    def test_unregister(self):
        self.c.post("/api/v1/push/register/", {"token": TOKEN}, format="json")
        self.assertEqual(self.c.delete("/api/v1/push/register/", {"token": TOKEN}, format="json").status_code, 204)
        self.assertFalse(PushDevice.objects.exists())

    def test_notify_skips_users_without_devices(self):
        from .push import notify_users

        with patch("accounts.push.threading.Thread") as th:
            notify_users([self.user], "t", "b")
            th.assert_not_called()
            PushDevice.objects.create(user=self.user, token=TOKEN)
            notify_users([self.user], "t", "b")
            th.assert_called_once()
