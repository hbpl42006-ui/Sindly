import AsyncStorage from "@react-native-async-storage/async-storage";
import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from "./authStorage";

/**
 * Dev network note (mirrors the documented Kotlin-era setup): when
 * running against a Django dev server on your PC, set API_BASE_URL
 * to http://<YOUR_LAN_IP>:8000/api/v1/ so a physical phone on the
 * same Wi-Fi can reach it. 10.0.2.2 only works from the Android
 * emulator, never a real device. Never ship a plain-HTTP LAN URL in
 * a release build.
 */
const PROD_API_BASE_URL = "https://api.sindly.store/api/v1/";
const DEV_API_BASE_URL = "http://10.159.109.220:8000/api/v1/";

// EXPO_PUBLIC_API_BASE_URL is inlined at build time (set per profile in eas.json).
// Without it: dev (Expo Go / metro) uses the LAN server, release builds use production.
export const API_BASE_URL: string =
  process.env.EXPO_PUBLIC_API_BASE_URL || (__DEV__ ? DEV_API_BASE_URL : PROD_API_BASE_URL);

const GUEST_ID_STORAGE_KEY = "sindly.guestId";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

type AuthExpiredListener = () => void;
let authExpiredListener: AuthExpiredListener | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAuthExpiredListener(listener: AuthExpiredListener | null) {
  authExpiredListener = listener;
}

export async function getGuestId(): Promise<string | null> {
  return AsyncStorage.getItem(GUEST_ID_STORAGE_KEY);
}

export async function clearGuestIdentity() {
  await AsyncStorage.removeItem(GUEST_ID_STORAGE_KEY);
}

async function performTokenRefresh(): Promise<string | null> {
  const refresh = await getRefreshToken();
  if (!refresh) return null;

  try {
    const { data } = await axios.post<{ access: string; refresh?: string }>(
      `${API_BASE_URL}auth/token/refresh/`,
      { refresh },
      { timeout: 10000, headers: { "Content-Type": "application/json" } }
    );
    await saveTokens(data.access, data.refresh ?? refresh);
    return data.access;
  } catch {
    await clearTokens();
    authExpiredListener?.();
    return null;
  }
}

// Attach JWT access token (when signed in) and persisted guest id.
apiClient.interceptors.request.use(
  async (config) => {
    const [accessToken, guestId] = await Promise.all([
      getAccessToken(),
      AsyncStorage.getItem(GUEST_ID_STORAGE_KEY),
    ]);
    if (accessToken) {
      config.headers["Authorization"] = `Bearer ${accessToken}`;
    }
    if (guestId) {
      config.headers["X-Guest-Id"] = guestId;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

// Persist guest id from responses and transparently refresh expired JWTs once.
apiClient.interceptors.response.use(
  async (response) => {
    const guestId = response.headers["x-guest-id"];
    if (guestId) {
      await AsyncStorage.setItem(GUEST_ID_STORAGE_KEY, guestId);
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableConfig | undefined;
    const isAuthEndpoint =
      originalRequest?.url?.includes("auth/otp/") ||
      originalRequest?.url?.includes("auth/token/");

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint
    ) {
      const hasToken = await getAccessToken();
      if (hasToken) {
        originalRequest._retry = true;
        if (!refreshPromise) {
          refreshPromise = performTokenRefresh().finally(() => {
            refreshPromise = null;
          });
        }
        const nextAccess = await refreshPromise;
        if (nextAccess) {
          originalRequest.headers["Authorization"] = `Bearer ${nextAccess}`;
          return apiClient(originalRequest);
        }
      }
    }

    return Promise.reject(error);
  }
);
