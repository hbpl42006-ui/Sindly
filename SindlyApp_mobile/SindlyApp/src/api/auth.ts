import { apiClient } from "./client";
import {
  OtpRequestResponse,
  OtpVerifyResponse,
  UserProfile,
} from "../types";

export async function requestOtp(phoneNumber: string): Promise<OtpRequestResponse> {
  const { data } = await apiClient.post<OtpRequestResponse>("auth/otp/request/", {
    phone_number: phoneNumber,
  });
  return data;
}

export async function verifyOtp(
  phoneNumber: string,
  otp: string,
  guestId?: string | null
): Promise<OtpVerifyResponse> {
  const payload: Record<string, string> = {
    phone_number: phoneNumber,
    otp,
  };
  if (guestId) {
    payload.guest_id = guestId;
  }
  const { data } = await apiClient.post<OtpVerifyResponse>("auth/otp/verify/", payload);
  return data;
}

export async function fetchProfile(): Promise<UserProfile> {
  const { data } = await apiClient.get<UserProfile>("auth/me/");
  return data;
}

export async function updateProfile(
  payload: Partial<Pick<UserProfile, "first_name" | "last_name" | "email">>
): Promise<UserProfile> {
  const { data } = await apiClient.patch<UserProfile>("auth/me/", payload);
  return data;
}
