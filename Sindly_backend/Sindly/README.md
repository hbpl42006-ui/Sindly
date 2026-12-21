# Sindly Backend (Django + DRF)

Phase 1 (catalog: categories/merchants/products) + Phase 2 (product
details + cart with single-store enforcement), built fresh per the
Sindly project documentation.

## Setup

```bash
cd backend   # or wherever you place this folder
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

python manage.py migrate
python manage.py seed_demo_data     # optional demo data: 3 merchants, 12 products
python manage.py createsuperuser    # optional, for /admin/
```

## Run (LAN-accessible, for a physical phone running the RN app)

```bash
python manage.py runserver 0.0.0.0:8000
```

Find your PC's LAN IP (`ipconfig` on Windows, `ifconfig`/`ip a` on
Mac/Linux) and put `http://<YOUR_LAN_IP>:8000/api/v1/` into the
mobile app's `API_BASE_URL` (see `mobile/src/api/client.ts`). Make
sure your firewall allows inbound connections on port 8000, and that
the phone is on the same Wi-Fi network as the PC. The Android
emulator's special alias `10.0.2.2` does **not** work on a physical
device — only the LAN IP does.

## API summary (all under `/api/v1/`)

| Endpoint | Method | Purpose |
|---|---|---|
| `categories/` | GET | List active categories |
| `merchants/` | GET | List active merchants (optional `?zone=`) |
| `products/` | GET | List products (optional `?merchant=`, `?category=`) |
| `products/{id}/` | GET | Full product detail incl. variants + stock |
| `cart/` | GET | Current cart (creates an empty one if needed) |
| `cart/` | DELETE | Clear the cart |
| `cart/items/` | POST | Add item `{variant_id, quantity}`; 409 `CART_STORE_CONFLICT` on cross-merchant add |
| `cart/items/{id}/` | PATCH | Update quantity `{quantity}` |
| `cart/items/{id}/` | DELETE | Remove line item |
| `cart/replace-store/` | POST | Atomically clear cart + add from a new merchant |

Guest users are tracked via an `X-Guest-Id` header, automatically
issued on the first request and echoed back in every response —
the mobile app persists it and resends it on every call.

## Tests

```bash
python manage.py test
```

Covers the Phase 2 acceptance checklist's backend-testable items:
stock limits, guest-cart isolation, duplicate-variant aggregation,
authoritative price computation, and the store-conflict / atomic
replace-store flow.

## Production notes (not yet done — flagged per the documentation)

- Switch `DATABASES` to PostgreSQL by setting `DB_ENGINE=django.db.backends.postgresql`
  plus `DB_NAME`/`DB_USER`/`DB_PASSWORD`/`DB_HOST`/`DB_PORT`.
- Set `DJANGO_DEBUG=false`, a real `DJANGO_SECRET_KEY`, and a strict
  `DJANGO_ALLOWED_HOSTS`.
- Serve behind HTTPS; tighten `CORS_ALLOWED_ORIGINS`.
- Phases 3–12 (accounts/login, checkout, orders, delivery, admin,
  etc.) are intentionally out of scope for this round.
