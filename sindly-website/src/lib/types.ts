export interface Category { id: number; name: string; slug: string; icon_url: string; sort_order: number }
export interface Merchant {
  id: number; name: string; slug: string; description: string; image_url: string; status: string;
  zone: number | null; zone_name: string; address_line: string; opens_at: string | null; closes_at: string | null;
}
export interface ProductListItem {
  id: number; name: string; slug: string; image_url: string; merchant_id: number; merchant_name: string;
  category_id: number | null; starting_price: string | null;
}
export interface ProductVariant {
  id: number; name: string; sku: string; price: string; is_active: boolean; in_stock: boolean; quantity_available: number;
}
export interface ProductDetail {
  id: number; name: string; slug: string; description: string; image_url: string;
  merchant_id: number; merchant_name: string; variants: ProductVariant[];
}
export interface CartItem {
  id: number; product_id: number; product_name: string; product_image_url: string; variant_id: number;
  variant_name: string; quantity: number; unit_price: string; line_total: string; is_available: boolean; price_changed: boolean;
}
export interface Cart {
  id: number; status: string; merchant_id: number | null; merchant_name: string; items: CartItem[];
  subtotal: string; total_quantity: number; distinct_item_count: number;
}
export interface CartMergeSummary { merchant_id: number | null; merchant_name: string; item_count: number; total_quantity: number }
export interface UserProfile {
  id: number; phone_number: string; phone_verified: boolean; email_verified?: boolean; first_name: string; last_name: string; email: string;
}
export interface EmailOtpRequestResponse { email: string; expires_in_seconds: number; resend_cooldown_seconds: number; message: string }
export interface OtpRequestResponse { phone_number: string; expires_in_seconds: number; resend_cooldown_seconds: number; message: string }
export interface OtpVerifyResponse {
  access: string; refresh: string; is_new_user: boolean; user: UserProfile; has_guest_cart: boolean; guest_cart_item_count: number;
}
export type AddressLabel = "home" | "work" | "other";
export interface CustomerAddress {
  id: number; label: AddressLabel; address_line: string; landmark: string; city: string; pincode: string;
  latitude: string | null; longitude: string | null; zone: number | null; zone_name: string; is_default: boolean;
}
export interface AddressPayload {
  label: AddressLabel; address_line: string; landmark?: string; city: string; pincode: string; is_default?: boolean;
}
export interface ZoneCheckResponse { serviceable: boolean; zone: { id: number; name: string; city: string } | null }
export interface Paginated<T> { count: number; next: string | null; previous: string | null; results: T[] }

export type OrderStatus =
  | "payment_pending" | "placed" | "confirmed" | "preparing" | "ready" | "out_for_delivery" | "delivered" | "cancelled";
export type PaymentMethod = "cod" | "online" | "cashfree";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export interface OrderItem {
  id: number; product_name_snapshot: string; variant_name_snapshot: string; unit_price_snapshot: string; quantity: number; line_total: string;
}
export interface OrderStatusHistory { id: number; status: OrderStatus; note: string; changed_at: string }
export interface OrderSummary {
  id: number; order_number: string; merchant_name_snapshot: string; status: OrderStatus; payment_method: PaymentMethod;
  payment_status: PaymentStatus; total_amount: string; item_count: number; total_quantity: number; created_at: string;
}
export interface OrderDetail {
  id: number; order_number: string; merchant: number; merchant_name_snapshot: string; status: OrderStatus;
  payment_method: PaymentMethod; payment_status: PaymentStatus; subtotal: string; delivery_fee: string;
  discount_amount?: string; coupon_code?: string; total_amount: string; address_label_snapshot: string;
  address_line_snapshot: string; landmark_snapshot: string; city_snapshot: string; pincode_snapshot: string;
  zone_name_snapshot: string; notes: string; total_quantity: number; items: OrderItem[];
  status_history: OrderStatusHistory[]; created_at: string; updated_at: string;
}
export interface OnlinePaymentSession {
  gateway: "cashfree"; payment_session_id: string; cashfree_order_id: string; environment: "SANDBOX" | "PRODUCTION";
}
export interface PaymentStatusResponse { order_status: OrderStatus; payment_status: PaymentStatus; is_final: boolean }
export interface CouponValidation {
  valid: boolean; code: string; discount_type: "percentage" | "flat"; discount_amount: string; cart_total: string; final_total: string;
}
export interface Announcement { id: number; title: string; message: string; image_url: string }
export interface ReferralInfo { code: string; link: string; share_message: string; total_referrals: number; completed_referrals: number }
export interface RecentSearchItem { id: number; query: string; updated_at: string }
export interface TrendingSearchItem { query: string; count: number }
export type SortOption = "relevance" | "price_asc" | "price_desc";
