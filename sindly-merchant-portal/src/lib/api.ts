import {
  CategoryOption,
  Coupon,
  CouponInput,
  CustomerInsights,
  PeakHours,
  SalesTrend,
  TopProduct,
  MerchantDashboard,
  MerchantOrder,
  MerchantProduct,
  MerchantStaff,
  OrderStatus,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

const ACCESS_KEY = "sindly_merchant_access";
const REFRESH_KEY = "sindly_merchant_refresh";
const STAFF_KEY = "sindly_merchant_staff";

export function saveSession(access: string, refresh: string, staff: MerchantStaff) {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
  localStorage.setItem(STAFF_KEY, JSON.stringify(staff));
}

export function clearSession() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(STAFF_KEY);
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getStoredStaff(): MerchantStaff | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(STAFF_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MerchantStaff;
  } catch {
    return null;
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data && (data.message || data.detail)) ||
      `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

export async function loginMerchant(email: string, password: string) {
  const data = await apiFetch<{
    access: string;
    refresh: string;
    staff: MerchantStaff;
  }>("/merchant/auth/login/", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  saveSession(data.access, data.refresh, data.staff);
  return data.staff;
}

export async function fetchDashboard(): Promise<MerchantDashboard> {
  return apiFetch<MerchantDashboard>("/merchant/dashboard/");
}

export async function fetchOrders(status?: string): Promise<MerchantOrder[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiFetch<MerchantOrder[]>(`/merchant/orders/${qs}`);
}

export async function updateOrderStatus(
  orderId: number,
  status: OrderStatus,
  note?: string
): Promise<MerchantOrder> {
  return apiFetch<MerchantOrder>(`/merchant/orders/${orderId}/status/`, {
    method: "PATCH",
    body: JSON.stringify({ status, note: note ?? "" }),
  });
}

export async function fetchCategories(): Promise<CategoryOption[]> {
  return apiFetch<CategoryOption[]>("/merchant/categories/");
}

export async function fetchProducts(): Promise<MerchantProduct[]> {
  return apiFetch<MerchantProduct[]>("/merchant/products/");
}

export async function createProduct(payload: {
  name: string;
  description: string;
  category: number | null;
  is_active: boolean;
  variants: {
    name: string;
    sku: string;
    price: string;
    initial_stock: number;
  }[];
}): Promise<MerchantProduct> {
  return apiFetch<MerchantProduct>("/merchant/products/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateProduct(
  id: number,
  payload: Record<string, unknown>
): Promise<MerchantProduct> {
  return apiFetch<MerchantProduct>(`/merchant/products/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteProduct(id: number): Promise<void> {
  return apiFetch<void>(`/merchant/products/${id}/`, {
    method: "DELETE",
  });
}

export async function updateInventory(
  variantId: number,
  payload: { quantity_available?: number; is_in_stock?: boolean }
) {
  return apiFetch(`/merchant/inventory/${variantId}/`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export const fetchSalesTrend = (period: string) =>
  apiFetch<SalesTrend>(`/merchant/analytics/sales-trend/?period=${period}`);

export const fetchTopProducts = (period: string, sort: "quantity" | "revenue") =>
  apiFetch<{ products: TopProduct[] }>(
    `/merchant/analytics/top-products/?period=${period}&sort=${sort}`
  );

export const fetchPeakHours = () => apiFetch<PeakHours>("/merchant/analytics/peak-hours/");

export const fetchCustomerInsights = () =>
  apiFetch<CustomerInsights>("/merchant/analytics/customer-insights/");

export const fetchCoupons = () => apiFetch<Coupon[]>("/merchant/coupons/");

export const createCoupon = (payload: CouponInput) =>
  apiFetch<Coupon>("/merchant/coupons/", { method: "POST", body: JSON.stringify(payload) });

export const updateCoupon = (id: number, payload: Partial<Coupon>) =>
  apiFetch<Coupon>(`/merchant/coupons/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deactivateCoupon = (id: number) =>
  apiFetch<void>(`/merchant/coupons/${id}/`, { method: "DELETE" });

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Upload a product image (multipart). XHR is used so we can report progress. */
export function uploadProductImage(
  productId: number,
  file: File,
  onProgress?: (percent: number) => void
): Promise<MerchantProduct> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/merchant/products/${productId}/image/`);
    const token = getAccessToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onerror = () => reject(new Error("Network error while uploading the image."));
    xhr.onload = () => {
      let data: { detail?: string } & Partial<MerchantProduct> = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON error body */
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data as MerchantProduct);
      } else {
        reject(new Error(data.detail || `Image upload failed (${xhr.status}).`));
      }
    };
    const form = new FormData();
    form.append("image", file);
    xhr.send(form);
  });
}

export async function deleteProductImage(productId: number): Promise<MerchantProduct> {
  return apiFetch<MerchantProduct>(`/merchant/products/${productId}/image/`, {
    method: "DELETE",
  });
}
