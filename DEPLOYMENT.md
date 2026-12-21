# Sindly — Deployment Guide (single VM, e.g. OCI Ubuntu)

Topology: **Nginx (TLS, static, reverse proxy) → Daphne (ASGI: HTTP + WebSockets) → PostgreSQL + Redis**.
The Next.js apps (admin panel, merchant portal) run as separate Node processes behind Nginx.
Paths below assume `/opt/sindly` and a `sindly` system user; adjust to taste.

## 1. System packages
```bash
sudo apt update && sudo apt install -y python3.12 python3.12-venv postgresql redis-server nginx certbot python3-certbot-nginx nodejs npm
sudo adduser --system --group --home /opt/sindly sindly
```

## 2. PostgreSQL
```bash
sudo -u postgres psql <<'SQL'
CREATE USER sindly WITH PASSWORD 'change-me';
CREATE DATABASE sindly OWNER sindly ENCODING 'UTF8';
SQL
```
Use `DATABASE_URL=postgres://sindly:change-me@localhost:5432/sindly`. Persistent connections
(`DB_CONN_MAX_AGE=60`) are enough for one VM. If you add many workers/VMs, put **PgBouncer** (transaction
pooling) in front and set `DB_CONN_MAX_AGE=0`.

## 3. Redis
Bind to localhost only (`bind 127.0.0.1` in `/etc/redis/redis.conf`), set `requirepass` if the port is
reachable by anything else, then `REDIS_URL=redis://:password@127.0.0.1:6379/0`.
Redis serves three roles: WebSocket channel layer, Django cache, rate-limit counters.

## 4. Backend install
```bash
sudo -u sindly -H bash -c '
  cd /opt/sindly && git clone https://github.com/hbpl42006-ui/Sindly.git app
  cd app/Sindly_backend/Sindly
  python3.12 -m venv /opt/sindly/venv
  /opt/sindly/venv/bin/pip install -r requirements.txt
  cp .env.example /opt/sindly/sindly.env && chmod 600 /opt/sindly/sindly.env   # then edit it
'
```
Edit `/opt/sindly/sindly.env` (see section 8 for every variable). Then:
```bash
cd /opt/sindly/app/Sindly_backend/Sindly
set -a; . /opt/sindly/sindly.env; set +a
/opt/sindly/venv/bin/python manage.py migrate
/opt/sindly/venv/bin/python manage.py collectstatic --noinput   # -> ./staticfiles (Django admin + DRF assets)
/opt/sindly/venv/bin/python manage.py check --deploy
/opt/sindly/venv/bin/python manage.py seed_admin_user ...        # create first platform admin (see command help)
```
`collectstatic` must be re-run on each deploy that upgrades Django/DRF. Media: with no bucket configured,
uploads go to `./media` (Nginx serves `/media/`); with `AWS_STORAGE_BUCKET_NAME` set they go to the bucket.

## 5. systemd — Daphne
`/etc/systemd/system/sindly-daphne.service`
```ini
[Unit]
Description=Sindly ASGI (Daphne)
After=network.target postgresql.service redis-server.service

[Service]
User=sindly
Group=sindly
WorkingDirectory=/opt/sindly/app/Sindly_backend/Sindly
EnvironmentFile=/opt/sindly/sindly.env
ExecStart=/opt/sindly/venv/bin/daphne -b 127.0.0.1 -p 8000 --proxy-headers sindly_backend.asgi:application
Restart=always
RestartSec=3
# hardening
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full

[Install]
WantedBy=multi-user.target
```
Logs go to stdout (JSON) → `journalctl -u sindly-daphne -f`.

### Daily housekeeping (deactivate expired coupons, purge old searches/OTPs)
`/etc/systemd/system/sindly-housekeeping.service`
```ini
[Unit]
Description=Sindly housekeeping
[Service]
Type=oneshot
User=sindly
WorkingDirectory=/opt/sindly/app/Sindly_backend/Sindly
EnvironmentFile=/opt/sindly/sindly.env
ExecStart=/opt/sindly/venv/bin/python manage.py housekeeping
```
`/etc/systemd/system/sindly-housekeeping.timer`
```ini
[Timer]
OnCalendar=*-*-* 03:30:00
Persistent=true
[Install]
WantedBy=timers.target
```
`sudo systemctl enable --now sindly-daphne sindly-housekeeping.timer`

> **Celery is intentionally not used.** Nothing in the request cycle is slow enough to need a task queue
> at demo / small-launch scale (broadcasts are in-memory channel sends; analytics are indexed ORM
> aggregations; SMS is a single short HTTP call). The only periodic work is the `housekeeping` command
> above. Revisit Celery when you add bulk push notifications or heavy report exports.

## 6. Nginx
`/etc/nginx/sites-available/sindly-api` (then `certbot --nginx -d api.example.com`)
```nginx
upstream sindly_asgi { server 127.0.0.1:8000; }

map $http_upgrade $connection_upgrade { default upgrade; '' close; }

server {
    listen 80;
    server_name api.example.com;
    # certbot adds the 443 server + redirect. Keep /api/v1/health/ reachable over HTTP for LB probes.

    client_max_body_size 10m;

    location /static/ { alias /opt/sindly/app/Sindly_backend/Sindly/staticfiles/; expires 7d; }
    location /media/  { alias /opt/sindly/app/Sindly_backend/Sindly/media/;       expires 7d; }

    # WebSockets (order tracking / rider location)
    location /ws/ {
        proxy_pass http://sindly_asgi;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 3600s;   # keep idle sockets open
    }

    location / {
        proxy_pass http://sindly_asgi;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;   # Django trusts this (SECURE_PROXY_SSL_HEADER)
    }
}
```
Rate limiting keys on the client IP, so `X-Forwarded-For` must be set by *your* Nginx only. (Daphne is bound to
127.0.0.1 so clients cannot bypass Nginx.) Firewall: open 80/443 only; keep 8000/5432/6379 closed.

## 7. Admin panel & merchant portal (Next.js)
```bash
cd /opt/sindly/app/sindly-admin-panel      # same steps for sindly-merchant-portal (port 3000)
cp .env.example .env.production            # NEXT_PUBLIC_API_BASE_URL=https://api.example.com/api/v1
npm ci && npm run build && npm start       # admin: :3001, merchant: :3000 — run under systemd like Daphne
```
Proxy `admin.example.com` → `127.0.0.1:3001` and `merchant.example.com` → `127.0.0.1:3000` in Nginx, and list both
origins in the backend's `CORS_ALLOWED_ORIGINS`. The API URL is baked in at build time: rebuild after changing it.
Mobile apps: set `API_BASE_URL` in `SindlyApp/src/api/client.ts` (and the rider app) to `https://api.example.com/api/v1/`
and `wss://` for sockets, then ship a new build.

## 8. Environment variables
See `Sindly_backend/Sindly/.env.example` (same names, with example values).

| Variable | Purpose |
|---|---|
| `DJANGO_DEBUG` | `false` in production. Turns on SSL redirect, secure cookies, HSTS, nosniff, X-Frame-Options DENY, and makes missing secrets a startup error. |
| `DJANGO_SECRET_KEY` | Required when DEBUG=false. Signs sessions/JWTs: rotate = everyone logs out. |
| `DJANGO_ALLOWED_HOSTS` | Required when DEBUG=false. Comma-separated API hostnames. |
| `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS` | Web-app origins allowed to call the API. Without them (and DEBUG=false) no browser origin is allowed. |
| `SECURE_SSL_REDIRECT`, `SECURE_HSTS_*` | TLS enforcement. `/api/v1/health/` is exempt from the redirect. |
| `DATABASE_URL` (or `DB_*`) | PostgreSQL. Falls back to SQLite if unset (dev only). |
| `DB_CONN_MAX_AGE` | Persistent DB connection lifetime (s). |
| `REDIS_URL`, `CACHE_REDIS_URL` | Channel layer (+ default cache). Unset → in-memory (single process only; WebSockets across workers break). |
| `CACHE_TTL_*` | TTLs for categories / trending / announcements caches. |
| `OTP_*`, `THROTTLE_*` | Rate limits (defaults: 3 OTP/phone/5 min, 30/IP/hour, checkout 20/min, coupon-validate 30/min). |
| `SINDLY_OTP_*` | OTP length/expiry/cooldown/attempts; `SINDLY_OTP_LOG_TO_CONSOLE` prints codes (dev only). |
| `SMS_BACKEND`, `MSG91_*`, `TWILIO_*` | OTP delivery. Missing credentials ⇒ falls back to the dev console backend with a warning (users get **no** SMS). |
| `AWS_*` | Optional S3-compatible media storage (OCI Object Storage). |
| `LOG_LEVEL`, `LOG_FORMAT`, `LOG_FILE` | Logging. JSON to stdout by default in production. |
| `SENTRY_DSN`, `SENTRY_*` | Optional error tracking; empty = disabled. |
| `REFERRAL_LINK_BASE` | Base URL for referral share links. |

## 9. Operations
* **Health check:** `GET /api/v1/health/` → `200 {"status":"ok","checks":{...}}` or `503` naming the failing dependency
  (database / cache / redis). Point your load balancer / uptime monitor at it.
* **Cache invalidation:** category and announcement caches are versioned and cleared automatically on model
  save/delete. Bulk `QuerySet.update()`/`bulk_create()` bypass signals — call `sindly_backend.cache_utils.invalidate("categories")`
  (or restart/flush Redis) after such bulk edits. Trending search is TTL-only (2 min).
* **Deploy update:** `git pull && pip install -r requirements.txt && manage.py migrate && collectstatic && systemctl restart sindly-daphne`.
* **Smoke test:** `manage.py check --deploy`, `curl -i https://api.example.com/api/v1/health/`, request an OTP and confirm the SMS arrives.

## Cashfree online payments

1. Add to `/opt/sindly/sindly.env` (never commit): `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`,
   `CASHFREE_ENVIRONMENT=SANDBOX` (`PRODUCTION` only after go-live), optional `CASHFREE_WEBHOOK_SECRET`.
2. `python manage.py migrate` then `sudo systemctl restart sindly-daphne`.
3. Cashfree dashboard > Developers > Webhooks: register
   `https://api.sindly.store/api/v1/payments/cashfree/webhook/` with the Payment Success, Payment Failed and
   Payment User Dropped events. Unsigned/invalid webhooks are rejected with 401.
4. Reconciliation for abandoned payments: run `python manage.py expire_pending_payments` every ~5 minutes
   (systemd timer, same pattern as `sindly-housekeeping.timer`, `OnUnitActiveSec=5min`). It cancels unpaid
   orders older than `PAYMENT_PENDING_EXPIRY_MINUTES` (30) and releases their stock.
5. Without credentials, Pay Online returns 503 `GATEWAY_NOT_CONFIGURED`; COD is unaffected.
