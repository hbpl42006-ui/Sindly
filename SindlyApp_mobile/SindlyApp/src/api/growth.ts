import { apiClient } from "./client";

export interface CouponValidation {
  valid: boolean;
  code: string;
  discount_type: "percentage" | "flat";
  discount_amount: string;
  cart_total: string;
  final_total: string;
}

export interface Announcement {
  id: number;
  title: string;
  message: string;
  image_url: string;
}

export interface ReferralInfo {
  code: string;
  link: string;
  share_message: string;
  total_referrals: number;
  completed_referrals: number;
}

export async function validateCoupon(
  code: string,
  cartTotal: string,
  merchantId: number | null
): Promise<CouponValidation> {
  const { data } = await apiClient.get<CouponValidation>("coupons/validate/", {
    params: { code, cart_total: cartTotal, merchant_id: merchantId ?? undefined },
  });
  return data;
}

export async function fetchActiveAnnouncements(): Promise<Announcement[]> {
  const { data } = await apiClient.get<Announcement[]>("announcements/active/");
  return data;
}

export async function fetchMyReferral(): Promise<ReferralInfo> {
  const { data } = await apiClient.get<ReferralInfo>("referrals/my-code/");
  return data;
}

export async function applyReferralCode(code: string): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>("referrals/apply/", { code });
  return data;
}
