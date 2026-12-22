"""Product image upload helpers: validate, normalise, store and delete.

Merchants upload a file; we verify it really is a jpg/png/webp (by decoding
it with Pillow, not by trusting the extension), downscale it to at most
1200x1200 and re-encode it. Re-encoding also strips EXIF/GPS metadata.
"""

import io
import os
import uuid

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.utils.text import slugify
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_DIMENSION = 1200
MAX_SOURCE_PIXELS = 50_000_000  # reject decompression bombs before decoding
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
UPLOAD_DIR = "products"


class ImageValidationError(ValueError):
    pass


def process_upload(upload, name_hint: str = "product"):
    """Return (ContentFile, extension) for a validated, resized image."""
    ext = os.path.splitext(getattr(upload, "name", "") or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ImageValidationError("Only JPG, PNG or WEBP images are allowed.")
    if upload.size > MAX_UPLOAD_BYTES:
        raise ImageValidationError("Image is too large. Maximum size is 5 MB.")
    try:
        img = Image.open(upload)
        fmt = img.format
        if fmt not in ALLOWED_FORMATS:
            raise ImageValidationError("Only JPG, PNG or WEBP images are allowed.")
        if img.width * img.height > MAX_SOURCE_PIXELS:
            raise ImageValidationError("Image dimensions are too large.")
        img.load()
    except ImageValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise ImageValidationError("This file is not a valid image.")

    img = ImageOps.exif_transpose(img)
    img.thumbnail((MAX_DIMENSION, MAX_DIMENSION), Image.LANCZOS)
    has_alpha = img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info)
    buf = io.BytesIO()
    if has_alpha:
        img.convert("RGBA").save(buf, format="PNG", optimize=True)
        out_ext = ".png"
    else:
        img.convert("RGB").save(buf, format="JPEG", quality=85, optimize=True, progressive=True)
        out_ext = ".jpg"
    return ContentFile(buf.getvalue()), out_ext


def save_product_image(upload, product) -> str:
    """Process and store the upload; returns the storage name (products/...)."""
    content, ext = process_upload(upload)
    base = slugify(product.name)[:40] or "product"
    name = f"{UPLOAD_DIR}/{base}_{uuid.uuid4().hex[:10]}{ext}"
    return default_storage.save(name, content)


def storage_name_from_url(url: str) -> str:
    """Map a stored image URL back to its storage name, or '' if it isn't ours."""
    marker = f"/{UPLOAD_DIR}/"
    if not url or marker not in url:
        return ""
    name = UPLOAD_DIR + "/" + url.split(marker, 1)[1].split("?", 1)[0]
    if ".." in name or name.count("/") != 1:
        return ""
    return name


def delete_stored_image(url: str) -> None:
    """Delete the file behind one of our own uploaded image URLs (best effort)."""
    name = storage_name_from_url(url)
    if not name:
        return
    try:
        default_storage.delete(name)
    except Exception:  # noqa: BLE001 - storage clutter must never fail a request
        pass
