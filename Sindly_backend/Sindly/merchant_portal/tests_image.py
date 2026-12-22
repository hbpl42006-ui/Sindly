import io
import os
import shutil
import tempfile

from catalog.models import Category, Product
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from merchants.models import Merchant, ServiceZone
from PIL import Image
from rest_framework.test import APIClient

from .models import MerchantStaff

User = get_user_model()
TMP_MEDIA = tempfile.mkdtemp(prefix="sindly-test-media-")


def make_image(fmt="PNG", size=(2400, 1800), name="photo.png", mode="RGB"):
    buf = io.BytesIO()
    Image.new(mode, size, (200, 30, 30) if mode == "RGB" else (200, 30, 30, 128)).save(buf, format=fmt)
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


@override_settings(MEDIA_ROOT=TMP_MEDIA)
class ProductImageUploadTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TMP_MEDIA, ignore_errors=True)

    def setUp(self):
        zone = ServiceZone.objects.create(name="Z", city="Lucknow", is_active=True, pincodes=["226001"])
        cat = Category.objects.create(name="Grocery", slug="grocery")
        self.ma = Merchant.objects.create(name="A", slug="a", zone=zone)
        self.mb = Merchant.objects.create(name="B", slug="b", zone=zone)
        ua = User.objects.create_user(username="oa", email="a@s.test", password="Password123!")
        ub = User.objects.create_user(username="ob", email="b@s.test", password="Password123!")
        MerchantStaff.objects.create(user=ua, merchant=self.ma, role=MerchantStaff.Role.OWNER)
        MerchantStaff.objects.create(user=ub, merchant=self.mb, role=MerchantStaff.Role.OWNER)
        self.pa = Product.objects.create(merchant=self.ma, category=cat, name="Apple", slug="apple")
        self.pb = Product.objects.create(merchant=self.mb, category=cat, name="Pear", slug="pear")
        self.ca = self._client("a@s.test")
        self.cb = self._client("b@s.test")

    def _client(self, email):
        c = APIClient()
        r = c.post("/api/v1/merchant/auth/login/", {"email": email, "password": "Password123!"}, format="json")
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        return c

    def url(self, product):
        return f"/api/v1/merchant/products/{product.id}/image/"

    def _stored_path(self, image_url):
        return os.path.join(TMP_MEDIA, "products", image_url.rsplit("/", 1)[1])

    def test_valid_upload_resizes_and_sets_url(self):
        r = self.ca.post(self.url(self.pa), {"image": make_image()}, format="multipart")
        self.assertEqual(r.status_code, 200, r.data)
        url = r.data["image_url"]
        self.assertIn("/media/products/apple_", url)
        self.assertTrue(url.startswith("http"))
        self.pa.refresh_from_db()
        self.assertEqual(self.pa.image_url, url)
        with Image.open(self._stored_path(url)) as im:
            self.assertLessEqual(max(im.size), 1200)
            self.assertEqual(im.size, (1200, 900))  # aspect ratio kept

    def test_transparent_png_stays_png(self):
        r = self.ca.post(
            self.url(self.pa), {"image": make_image(size=(100, 100), mode="RGBA")}, format="multipart"
        )
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["image_url"].endswith(".png"))

    def test_webp_accepted(self):
        f = make_image(fmt="WEBP", size=(300, 300), name="p.webp")
        r = self.ca.post(self.url(self.pa), {"image": f}, format="multipart")
        self.assertEqual(r.status_code, 200)

    def test_invalid_file_type_rejected(self):
        f = SimpleUploadedFile("notes.txt", b"hello", content_type="text/plain")
        r = self.ca.post(self.url(self.pa), {"image": f}, format="multipart")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["code"], "INVALID_IMAGE")

    def test_fake_image_with_image_extension_rejected(self):
        f = SimpleUploadedFile("evil.jpg", b"<?php echo 1; ?>", content_type="image/jpeg")
        r = self.ca.post(self.url(self.pa), {"image": f}, format="multipart")
        self.assertEqual(r.status_code, 400)

    def test_gif_rejected(self):
        f = make_image(fmt="GIF", size=(10, 10), name="a.gif")
        self.assertEqual(self.ca.post(self.url(self.pa), {"image": f}, format="multipart").status_code, 400)

    def test_oversized_file_rejected(self):
        big = SimpleUploadedFile("big.jpg", b"\xff\xd8" + b"0" * (5 * 1024 * 1024 + 10), content_type="image/jpeg")
        r = self.ca.post(self.url(self.pa), {"image": big}, format="multipart")
        self.assertEqual(r.status_code, 400)
        self.assertIn("5 MB", r.data["detail"])
        self.pa.refresh_from_db()
        self.assertEqual(self.pa.image_url, "")

    def test_missing_file(self):
        r = self.ca.post(self.url(self.pa), {}, format="multipart")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["code"], "IMAGE_REQUIRED")

    def test_replacing_deletes_old_file(self):
        r1 = self.ca.post(self.url(self.pa), {"image": make_image(size=(200, 200))}, format="multipart")
        old = self._stored_path(r1.data["image_url"])
        self.assertTrue(os.path.exists(old))
        r2 = self.ca.post(self.url(self.pa), {"image": make_image(size=(200, 200))}, format="multipart")
        self.assertNotEqual(r1.data["image_url"], r2.data["image_url"])
        self.assertFalse(os.path.exists(old))
        self.assertTrue(os.path.exists(self._stored_path(r2.data["image_url"])))

    def test_delete_image(self):
        r1 = self.ca.post(self.url(self.pa), {"image": make_image(size=(200, 200))}, format="multipart")
        path = self._stored_path(r1.data["image_url"])
        r = self.ca.delete(self.url(self.pa))
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["image_url"], "")
        self.assertFalse(os.path.exists(path))

    def test_external_url_is_not_touched_on_replace(self):
        self.pa.image_url = "https://cdn.example.com/products/x.jpg"
        self.pa.save()
        r = self.ca.post(self.url(self.pa), {"image": make_image(size=(100, 100))}, format="multipart")
        self.assertEqual(r.status_code, 200)  # no crash, nothing deleted locally

    def test_other_merchants_product_is_404(self):
        r = self.ca.post(self.url(self.pb), {"image": make_image(size=(100, 100))}, format="multipart")
        self.assertEqual(r.status_code, 404)
        self.assertEqual(self.ca.delete(self.url(self.pb)).status_code, 404)

    def test_unauthenticated_rejected(self):
        r = APIClient().post(self.url(self.pa), {"image": make_image(size=(50, 50))}, format="multipart")
        self.assertIn(r.status_code, (401, 403))

    def test_image_url_is_read_only_on_create_and_update(self):
        r = self.ca.post(
            "/api/v1/merchant/products/",
            {"name": "Mango", "image_url": "https://evil.example/x.jpg", "variants": []},
            format="json",
        )
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["image_url"], "")
        r2 = self.ca.patch(
            f"/api/v1/merchant/products/{self.pa.id}/", {"image_url": "https://evil.example/y.jpg"}, format="json"
        )
        self.assertEqual(r2.status_code, 200)
        self.pa.refresh_from_db()
        self.assertEqual(self.pa.image_url, "")

    def test_text_edit_keeps_existing_image(self):
        r1 = self.ca.post(self.url(self.pa), {"image": make_image(size=(100, 100))}, format="multipart")
        self.ca.patch(f"/api/v1/merchant/products/{self.pa.id}/", {"name": "Apple Red"}, format="json")
        self.pa.refresh_from_db()
        self.assertEqual(self.pa.image_url, r1.data["image_url"])
