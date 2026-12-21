# Sindly Mobile App (React Native + Expo)

Phase 1 (Home: categories, merchants, products) + Phase 2 (Product
Details + Cart), built from scratch using Expo/React Native + TypeScript.

## Setup

```bash
cd mobile   # or wherever you place this folder
npm install
```

## Point the app at your backend

Open `src/api/client.ts` and set `API_BASE_URL` to your machine's LAN
IP, matching how you started the Django server:

```ts
export const API_BASE_URL = "http://<YOUR_LAN_IP>:8000/api/v1/";
```

Your phone and PC must be on the same Wi-Fi network, and the backend
must be started with `python manage.py runserver 0.0.0.0:8000` (not
`127.0.0.1`, which only accepts connections from the PC itself).

## Run

```bash
npx expo start
```

Scan the QR code with the **Expo Go** app (install it from the Play
Store) on your Android phone — no Android Studio or emulator needed
for day-to-day development. `npm run android` works too if you have
Android Studio/an emulator set up locally.

## What's implemented

- **Home** — category filter chips, nearby merchants, a 2-column
  product grid, pull-to-refresh, loading/error/empty states.
- **Product Details** — variant picker (size/pack), quantity
  stepper, stock-aware "Add to cart", and the documented
  cross-merchant conflict flow: adding from a second store shows a
  confirmation dialog and calls the atomic replace-store endpoint on
  "Clear Cart & Add".
- **Cart** — list/update/remove/clear, authoritative subtotal and
  item counts (always re-read from the backend, never computed
  client-side), price-changed and no-longer-available flags per line.
- **Guest cart identity** — persisted in `AsyncStorage` via an axios
  interceptor, so the cart survives app restarts without requiring
  login (Phase 3 auth is out of scope for this round).
- **Shared cart state** — a single `CartContext` feeds both the Cart
  screen and the tab-bar badge, so the badge count is never
  recalculated independently.
- Branding: app icon, Android adaptive icon, and splash screen use
  the Sindly logo mark; theme colors match the brand (orange
  `#FF6A1A` / dark slate `#2B2B2E`).

## Project structure

```
src/
  api/        axios client + guest-id persistence, catalog + cart calls
  components/ ProductCard, MerchantCard, CategoryChip, QuantityStepper,
              InitialsAvatar (image_url fallback), CartBadgeIcon, StateView
  context/    CartContext (shared cart state across screens)
  navigation/ bottom tabs (Home, Cart) + Home's internal stack
  screens/    HomeScreen, ProductDetailsScreen, CartScreen
  theme/      colors, spacing, radius, typography
  types/      shared TS interfaces matching the backend's API contract
```

## Not yet built (out of this round's scope)

Login/OTP, checkout/payments, order tracking, merchant/rider/admin
apps — these are Phases 3–12 in the project roadmap and were
explicitly excluded from this round.
