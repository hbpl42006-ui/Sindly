import axios from "axios";
import * as SecureStore from "expo-secure-store";

// Set EXPO_PUBLIC_API_BASE_URL per build profile (see eas.json); production by default.
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || "https://api.sindly.store/api/v1/";

const ACCESS_KEY = "sindly.rider.access";
const REFRESH_KEY = "sindly.rider.refresh";

export async function saveRiderTokens(access: string, refresh: string) {
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, access),
    SecureStore.setItemAsync(REFRESH_KEY, refresh),
  ]);
}

export async function getRiderAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_KEY);
}

export async function clearRiderTokens() {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
  ]);
}

export const riderApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: { "Content-Type": "application/json" },
});

riderApi.interceptors.request.use(async (config) => {
  const token = await getRiderAccessToken();
  if (token) {
    config.headers["Authorization"] = `Bearer ${token}`;
  }
  return config;
});
