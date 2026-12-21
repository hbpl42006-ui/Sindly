import {
  AdminCategory,
  AdminDashboard,
  AdminMerchant,
  AdminMerchantDetail,
  AdminOrderDetail,
  AdminOrderSummary,
  AdminRider,
  AdminUser,
  AdminZone,
  Announcement,
  AnnouncementInput,
  Coupon,
  CouponInput,
  LeaderboardRow,
  PlatformTrend,
  Retention,
  RiderPerfRow,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

const ACCESS_KEY = "sindly_admin_access";
const USER_KEY = "sindly_admin_user";

export function saveAdminSession(access: string, admin: AdminUser) {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(USER_KEY, JSON.stringify(admin));
}

export function clearAdminSession() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getStoredAdmin(): AdminUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data && (data.message || data.detail)) || `Request failed (${res.status})`
    );
  }
  return data as T;
}

export async function loginAdmin(email: string, password: string) {
  const data = await apiFetch<{ access: string; admin: AdminUser }>(
    "/admin/login/",
    { method: "POST", body: JSON.stringify({ email, password }) }
  );
  saveAdminSession(data.access, data.admin);
  return data.admin;
}

export const fetchDashboard = () => apiFetch<AdminDashboard>("/admin/dashboard/");

export const fetchMerchants = (params?: { search?: string; status?: string }) => {
  const q = new URLSearchParams();
  if (params?.search) q.set("search", params.search);
  if (params?.status) q.set("status", params.status);
  const qs = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<AdminMerchant[]>(`/admin/merchants/${qs}`);
};

export const fetchMerchantDetail = (id: number) =>
  apiFetch<AdminMerchantDetail>(`/admin/merchants/${id}/`);

export const updateMerchantStatus = (
  id: number,
  status: "active" | "suspended",
  reason = ""
) =>
  apiFetch<AdminMerchant>(`/admin/merchants/${id}/status/`, {
    method: "PATCH",
    body: JSON.stringify({ status, reason }),
  });

export const createMerchantStaff = (
  merchantId: number,
  payload: { email: string; name?: string; role?: "owner" | "staff"; password?: string }
) =>
  apiFetch<{ id: number; email: string; generated_password?: string }>(
    `/admin/merchants/${merchantId}/staff/`,
    { method: "POST", body: JSON.stringify(payload) }
  );

export const resetMerchantStaffPassword = (merchantId: number, staffId: number) =>
  apiFetch<{ email: string; generated_password: string }>(
    `/admin/merchants/${merchantId}/staff/${staffId}/reset-password/`,
    { method: "POST" }
  );

export const fetchRiders = () => apiFetch<AdminRider[]>("/admin/riders/");

export const verifyRider = (
  id: number,
  verification_status: "approved" | "rejected",
  reason = ""
) =>
  apiFetch<AdminRider>(`/admin/riders/${id}/verify/`, {
    method: "PATCH",
    body: JSON.stringify({ verification_status, reason }),
  });

export const fetchOrders = (params?: {
  status?: string;
  search?: string;
  zone?: string;
}) => {
  const q = new URLSearchParams();
  if (params?.status) q.set("status", params.status);
  if (params?.search) q.set("search", params.search);
  if (params?.zone) q.set("zone", params.zone);
  const qs = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<AdminOrderSummary[]>(`/admin/orders/${qs}`);
};

export const fetchOrderDetail = (id: number) =>
  apiFetch<AdminOrderDetail>(`/admin/orders/${id}/`);

export const cancelOrder = (id: number, reason: string) =>
  apiFetch<AdminOrderDetail>(`/admin/orders/${id}/cancel/`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });

export const fetchCategories = () =>
  apiFetch<AdminCategory[]>("/admin/categories/");

export const createCategory = (payload: {
  name: string;
  sort_order: number;
  is_active: boolean;
}) =>
  apiFetch<AdminCategory>("/admin/categories/", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateCategory = (
  id: number,
  payload: Partial<{ name: string; sort_order: number; is_active: boolean }>
) =>
  apiFetch<AdminCategory>(`/admin/categories/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deactivateCategory = (id: number) =>
  apiFetch<AdminCategory>(`/admin/categories/${id}/`, { method: "DELETE" });

export const fetchZones = () => apiFetch<AdminZone[]>("/admin/zones/");

export const onboardMerchant = (payload: {
  name: string;
  description?: string;
  address_line?: string;
  zone: number;
  owner_email: string;
  owner_name?: string;
}) =>
  apiFetch<{
    merchant: AdminMerchant;
    owner: { id: number; email: string; name: string };
    generated_password: string;
  }>("/admin/merchants/create/", { method: "POST", body: JSON.stringify(payload) });

export const createMerchant = (payload: {
  name: string;
  address_line?: string;
  zone?: number | null;
}) =>
  apiFetch<AdminMerchant>("/admin/merchants/", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const createRider = (payload: {
  name: string;
  phone_number: string;
  vehicle_type: string;
  zone?: number | null;
  verification_status: "approved" | "pending" | "rejected";
}) =>
  apiFetch<AdminRider>("/admin/riders/", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchPlatformTrend = (period: string) =>
  apiFetch<PlatformTrend>(`/admin/analytics/platform-trend/?period=${period}`);

export const fetchLeaderboard = (period: string, sort: "revenue" | "orders") =>
  apiFetch<{ merchants: LeaderboardRow[] }>(
    `/admin/analytics/merchant-leaderboard/?period=${period}&sort=${sort}`
  );

export const fetchRiderPerformance = (period: string) =>
  apiFetch<{ riders: RiderPerfRow[] }>(`/admin/analytics/rider-performance/?period=${period}`);

export const fetchRetention = () => apiFetch<Retention>("/admin/analytics/retention/");

export const fetchCoupons = () => apiFetch<Coupon[]>("/admin/coupons/");
export const createCoupon = (payload: CouponInput) =>
  apiFetch<Coupon>("/admin/coupons/", { method: "POST", body: JSON.stringify(payload) });
export const updateCoupon = (id: number, payload: Partial<Coupon>) =>
  apiFetch<Coupon>(`/admin/coupons/${id}/`, { method: "PATCH", body: JSON.stringify(payload) });
export const deactivateCoupon = (id: number) =>
  apiFetch<unknown>(`/admin/coupons/${id}/`, { method: "DELETE" });

export const fetchAnnouncements = () => apiFetch<Announcement[]>("/admin/announcements/");
export const createAnnouncement = (payload: AnnouncementInput) =>
  apiFetch<Announcement>("/admin/announcements/", { method: "POST", body: JSON.stringify(payload) });
export const updateAnnouncement = (id: number, payload: AnnouncementInput) =>
  apiFetch<Announcement>(`/admin/announcements/${id}/`, { method: "PATCH", body: JSON.stringify(payload) });
export const deleteAnnouncement = (id: number) =>
  apiFetch<unknown>(`/admin/announcements/${id}/`, { method: "DELETE" });
