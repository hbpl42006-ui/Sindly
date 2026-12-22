import { apiClient } from "./client";
import {
  EmailOtpRequestResponse,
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

// ---- Email OTP (current login channel while SMS/DLT is pending). The phone functions above are
// kept so switching back to SMS later is a one-line change in AuthContext.
export async function requestEmailOtp(email: string): Promise<EmailOtpRequestResponse> {
  const { data } = await apiClient.post<EmailOtpRequestResponse>("auth/otp/request/", { email }, { timeout: 30000 });
  return data;
}

export async function verifyEmailOtp(
  email: string,
  otp: string,
  guestId?: string | null
): Promise<OtpVerifyResponse> {
  const payload: Record<string, string> = { email, otp };
  if (guestId) payload.guest_id = guestId;
  const { data } = await apiClient.post<OtpVerifyResponse>("auth/otp/verify/", payload, {
    timeout: 30000, // first login creates the account; do not give up at 10s on slow mobile data
  });
  return data;
}
