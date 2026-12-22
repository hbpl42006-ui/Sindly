import { API_BASE } from "./config";
import type * as T from "./types";

const K = { access: "sindly.access", refresh: "sindly.refresh", guest: "sindly.guestId" };
const isBrowser = () => typeof window !== "undefined";
const ls = {
  get: (k: string) => (isBrowser() ? window.localStorage.getItem(k) : null),
  set: (k: string, v: string) => isBrowser() && window.localStorage.setItem(k, v),
  del: (k: string) => isBrowser() && window.localStorage.removeItem(k),
};

export const tokens = {
  access: () => ls.get(K.access),
  refresh: () => ls.get(K.refresh),
  save: (access: string, refresh?: string) => {
    ls.set(K.access, access);
    if (refresh) ls.set(K.refresh, refresh);
  },
  clear: () => {
    ls.del(K.access);
    ls.del(K.refresh);
  },
};
export const guest = { id: () => ls.get(K.guest), clear: () => ls.del(K.guest) };
export const AUTH_EXPIRED_EVENT = "sindly:auth-expired";

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, data: unknown, message: string) {
    super(message);
    this.status = status;
    this.data = data;
  }
  get code(): string | undefined {
    return (this.data as { code?: string } | null)?.code;
  }
}

function messageFrom(data: unknown, fallback: string): string {
  if (typeof data === "string") return data;
  if (data && typeof data === "object") {
    const r = data as Record<string, unknown>;
    if (typeof r.message === "string") return r.message;
    if (Array.isArray(r.message) && typeof r.message[0] === "string") return r.message[0];
    if (typeof r.detail === "string") return r.detail;
    for (const key of Object.keys(r)) {
      if (key === "code") continue;
      const v = r[key];
      if (typeof v === "string") return v;
      if (Array.isArray(v) && typeof v[0] === "string") return `${key === "non_field_errors" ? "" : key + ": "}${v[0]}`;
    }
  }
  return fallback;
}

export function errMsg(e: unknown, fallback = "Something went wrong. Please try again."): string {
  if (e instanceof ApiError) return messageFrom(e.data, fallback);
  if (e instanceof TypeError) return "Could not reach the server. Check your connection.";
  return e instanceof Error ? e.message : fallback;
}

type Opts = { method?: string; body?: unknown; params?: Record<string, string | number | boolean | null | undefined> };
let refreshing: Promise<string | null> | null = null;

async function doRefresh(): Promise<string | null> {
  const refresh = tokens.refresh();
  if (!refresh) return null;
  try {
    const res = await fetch(`${API_BASE}auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) throw new Error("refresh failed");
    const data = (await res.json()) as { access: string; refresh?: string };
    tokens.save(data.access, data.refresh ?? refresh);
    return data.access;
  } catch {
    tokens.clear();
    if (isBrowser()) window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    return null;
  }
}

async function request<R>(path: string, opts: Opts = {}, retried = false): Promise<R> {
  const url = new URL(path, API_BASE);
  for (const [k, v] of Object.entries(opts.params ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const access = tokens.access();
  if (access) headers["Authorization"] = `Bearer ${access}`;
  const g = guest.id();
  if (g) headers["X-Guest-Id"] = g;

  const res = await fetch(url.toString(), {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const gid = res.headers.get("x-guest-id");
  if (gid) ls.set(K.guest, gid);

  if (res.status === 401 && access && !retried && !/auth\/(otp|token)\//.test(path)) {
    refreshing ??= doRefresh().finally(() => (refreshing = null));
    const next = await refreshing;
    if (next) return request<R>(path, opts, true);
  }
  if (res.status === 204) return undefined as R;
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) throw new ApiError(res.status, data, messageFrom(data, `Request failed (${res.status})`));
  return data as R;
}

const get = <R>(p: string, params?: Opts["params"]) => request<R>(p, { params });
const send = <R>(method: string, p: string, body?: unknown) => request<R>(p, { method, body });

// ---- auth
// Email OTP is the active login channel (SMS/DLT pending). The backend still accepts `phone_number`
// on the same endpoints, so switching back later only means changing these two calls.
export const requestOtp = (email: string) => send<T.EmailOtpRequestResponse>("POST", "auth/otp/request/", { email });
export const verifyOtp = (email: string, otp: string, guest_id?: string | null) =>
  send<T.OtpVerifyResponse>("POST", "auth/otp/verify/", guest_id ? { email, otp, guest_id } : { email, otp });
export const fetchProfile = () => get<T.UserProfile>("auth/me/");
export const updateProfile = (p: Partial<Pick<T.UserProfile, "first_name" | "last_name" | "email">>) =>
  send<T.UserProfile>("PATCH", "auth/me/", p);

// ---- catalog
export const fetchCategories = async () => (await get<T.Paginated<T.Category>>("categories/")).results;
export const fetchMerchants = async () => (await get<T.Paginated<T.Merchant>>("merchants/")).results;
export const fetchProducts = async (params?: { merchant?: number; category?: number }) =>
  (await get<T.Paginated<T.ProductListItem>>("products/", params)).results;
export const fetchProduct = (id: number) => get<T.ProductDetail>(`products/${id}/`);

// ---- cart
export const fetchCart = () => get<T.Cart>("cart/");
export const addCartItem = (variant_id: number, quantity: number) => send<T.Cart>("POST", "cart/items/", { variant_id, quantity });
export const replaceStoreAndAdd = (variant_id: number, quantity: number) =>
  send<T.Cart>("POST", "cart/replace-store/", { variant_id, quantity });
export const updateCartItem = (id: number, quantity: number) => send<T.Cart>("PATCH", `cart/items/${id}/`, { quantity });
export const removeCartItem = (id: number) => send<T.Cart>("DELETE", `cart/items/${id}/`);
export const clearCart = () => send<T.Cart>("DELETE", "cart/");
export const mergeGuestCart = (guest_id: string | null, resolution: "merge" | "keep_user" | "replace_with_guest" = "merge") =>
  send<{ merged: boolean; cart: T.Cart }>("POST", "cart/merge/", guest_id ? { resolution, guest_id } : { resolution });

// ---- addresses
export const fetchAddresses = () => get<T.CustomerAddress[]>("addresses/");
export const createAddress = (p: T.AddressPayload) => send<T.CustomerAddress>("POST", "addresses/", p);
export const updateAddress = (id: number, p: Partial<T.AddressPayload>) => send<T.CustomerAddress>("PATCH", `addresses/${id}/`, p);
export const deleteAddress = (id: number) => send<void>("DELETE", `addresses/${id}/`);
export const setDefaultAddress = (id: number) => send<T.CustomerAddress>("POST", `addresses/${id}/set-default/`);
export const checkServiceZone = (pincode: string) => get<T.ZoneCheckResponse>("service-zones/check/", { pincode });

// ---- growth
export const validateCoupon = (code: string, cart_total: string, merchant_id: number | null) =>
  get<T.CouponValidation>("coupons/validate/", { code, cart_total, merchant_id });
export const fetchAnnouncements = () => get<T.Announcement[]>("announcements/active/");
export const fetchMyReferral = () => get<T.ReferralInfo>("referrals/my-code/");

// ---- search
export const searchProducts = (p: { q?: string; category?: number | null; max_price?: string; sort?: T.SortOption }) =>
  get<T.Paginated<T.ProductListItem>>("search/products/", { ...p, category: p.category ?? undefined });
export const searchMerchants = (q: string) => get<T.Paginated<T.Merchant>>("search/merchants/", { q });
export const fetchSuggestions = async (q: string) =>
  q.trim() ? (await get<{ suggestions: string[] }>("search/suggestions/", { q })).suggestions : [];
export const fetchRecentSearches = async () => (await get<{ results: T.RecentSearchItem[] }>("search/recent/")).results;
export const clearRecentSearches = () => send<void>("DELETE", "search/recent/");
export const fetchTrendingSearches = async () => (await get<{ results: T.TrendingSearchItem[] }>("search/trending/")).results;

// ---- orders
export const placeOrder = (p: { address_id: number; payment_method: "cod" | "cashfree"; notes?: string; coupon_code?: string }) =>
  send<T.OrderDetail & { online_payment?: T.OnlinePaymentSession }>("POST", "checkout/", p);
export const fetchOrders = async () => {
  const d = await get<T.OrderSummary[] | T.Paginated<T.OrderSummary>>("orders/");
  return Array.isArray(d) ? d : d.results;
};
export const fetchOrder = (id: number) => get<T.OrderDetail>(`orders/${id}/`);
export const fetchPaymentStatus = (id: number) => get<T.PaymentStatusResponse>(`orders/${id}/payment-status/`);
