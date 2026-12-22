import AsyncStorage from "@react-native-async-storage/async-storage";
import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { API_BASE_URL } from "../api/client";
import {
  CategoryOption,
  MerchantDashboard,
  MerchantOrder,
  MerchantProduct,
  MerchantStaff,
  OrderStatus,
} from "./types";

// Merchant session is kept completely separate from the customer session.
const ACCESS_KEY = "sindly.merchant.access";
const REFRESH_KEY = "sindly.merchant.refresh";
const STAFF_KEY = "sindly.merchant.staff";

const secureSet = (k: string, v: string) =>
  Platform.OS === "web" ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v);
const secureGet = (k: string) =>
  Platform.OS === "web" ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k);
const secureDel = (k: string) =>
  Platform.OS === "web" ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k);

export async function saveMerchantSession(access: string, refresh: string, staff: MerchantStaff) {
  await Promise.all([
    secureSet(ACCESS_KEY, access),
    secureSet(REFRESH_KEY, refresh),
    AsyncStorage.setItem(STAFF_KEY, JSON.stringify(staff)),
  ]);
}

export async function loadMerchantSession(): Promise<MerchantStaff | null> {
  const [token, raw] = await Promise.all([secureGet(ACCESS_KEY), AsyncStorage.getItem(STAFF_KEY)]);
  if (!token || !raw) return null;
  try {
    return JSON.parse(raw) as MerchantStaff;
  } catch {
    return null;
  }
}

export async function clearMerchantSession() {
  await Promise.all([secureDel(ACCESS_KEY), secureDel(REFRESH_KEY), AsyncStorage.removeItem(STAFF_KEY)]);
}

let expiredListener: (() => void) | null = null;
export function setMerchantExpiredListener(fn: (() => void) | null) {
  expiredListener = fn;
}

export const merchantClient = axios.create({ baseURL: API_BASE_URL, timeout: 20000 });

merchantClient.interceptors.request.use(async (config) => {
  const token = await secureGet(ACCESS_KEY);
  if (token) config.headers["Authorization"] = `Bearer ${token}`;
  return config;
});

let refreshing: Promise<string | null> | null = null;
async function refreshAccess(): Promise<string | null> {
  const refresh = await secureGet(REFRESH_KEY);
  if (!refresh) return null;
  try {
    const { data } = await axios.post<{ access: string; refresh?: string }>(
      `${API_BASE_URL}auth/token/refresh/`,
      { refresh },
      { timeout: 15000 }
    );
    await secureSet(ACCESS_KEY, data.access);
    if (data.refresh) await secureSet(REFRESH_KEY, data.refresh);
    return data.access;
  } catch {
    return null;
  }
}

merchantClient.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (error.response?.status === 401 && original && !original._retry && !original.url?.includes("auth/")) {
      original._retry = true;
      refreshing = refreshing ?? refreshAccess().finally(() => (refreshing = null));
      const next = await refreshing;
      if (next) {
        original.headers["Authorization"] = `Bearer ${next}`;
        return merchantClient(original);
      }
      await clearMerchantSession();
      expiredListener?.();
    }
    return Promise.reject(error);
  }
);

export async function merchantLogin(email: string, password: string): Promise<MerchantStaff> {
  const { data } = await merchantClient.post<{ access: string; refresh: string; staff: MerchantStaff }>(
    "merchant/auth/login/",
    { email: email.trim(), password }
  );
  await saveMerchantSession(data.access, data.refresh, data.staff);
  return data.staff;
}

export const fetchDashboard = async () =>
  (await merchantClient.get<MerchantDashboard>("merchant/dashboard/")).data;

export const fetchOrders = async (status?: string) =>
  (await merchantClient.get<MerchantOrder[]>("merchant/orders/", { params: status ? { status } : {} })).data;

export const updateOrderStatus = async (id: number, status: OrderStatus) =>
  (await merchantClient.patch<MerchantOrder>(`merchant/orders/${id}/status/`, { status, note: "" })).data;

export const fetchProducts = async () =>
  (await merchantClient.get<MerchantProduct[]>("merchant/products/")).data;

export const fetchCategories = async () =>
  (await merchantClient.get<CategoryOption[]>("merchant/categories/")).data;

export interface NewProductInput {
  name: string;
  description: string;
  category: number | null;
  variant_name: string;
  sku: string;
  price: string;
  stock: number;
}

export const createProduct = async (p: NewProductInput) =>
  (
    await merchantClient.post<MerchantProduct>("merchant/products/", {
      name: p.name,
      description: p.description,
      category: p.category,
      is_active: true,
      variants: [{ name: p.variant_name, sku: p.sku, price: p.price, initial_stock: p.stock }],
    })
  ).data;

export const updateProduct = async (id: number, patch: Record<string, unknown>) =>
  (await merchantClient.patch<MerchantProduct>(`merchant/products/${id}/`, patch)).data;

export const deleteProduct = async (id: number) => {
  await merchantClient.delete(`merchant/products/${id}/`);
};

export const updateInventory = async (
  variantId: number,
  patch: { quantity_available?: number; is_in_stock?: boolean }
) => (await merchantClient.patch(`merchant/inventory/${variantId}/`, patch)).data;

export async function uploadProductImage(productId: number, uri: string, mime = "image/jpeg") {
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  const form = new FormData();
  // React Native's FormData accepts a {uri,name,type} file descriptor.
  form.append("image", { uri, name: `product.${ext}`, type: mime } as unknown as Blob);
  const { data } = await merchantClient.post<MerchantProduct>(
    `merchant/products/${productId}/image/`,
    form,
    { headers: { "Content-Type": "multipart/form-data" }, timeout: 60000, transformRequest: (d) => d }
  );
  return data;
}

export const deleteProductImage = async (productId: number) =>
  (await merchantClient.delete<MerchantProduct>(`merchant/products/${productId}/image/`)).data;
