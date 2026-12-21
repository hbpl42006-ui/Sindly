import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const ACCESS_TOKEN_KEY = "sindly.accessToken";
const REFRESH_TOKEN_KEY = "sindly.refreshToken";

async function setSecret(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getSecret(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function removeSecret(key: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveTokens(access: string, refresh: string): Promise<void> {
  await Promise.all([
    setSecret(ACCESS_TOKEN_KEY, access),
    setSecret(REFRESH_TOKEN_KEY, refresh),
  ]);
}

export async function getAccessToken(): Promise<string | null> {
  return getSecret(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return getSecret(REFRESH_TOKEN_KEY);
}

export async function clearTokens(): Promise<void> {
  await Promise.all([
    removeSecret(ACCESS_TOKEN_KEY),
    removeSecret(REFRESH_TOKEN_KEY),
  ]);
}
