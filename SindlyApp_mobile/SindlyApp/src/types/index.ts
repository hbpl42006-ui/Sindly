export interface Category {
  id: number;
  name: string;
  slug: string;
  icon_url: string;
  sort_order: number;
}

export interface Merchant {
  id: number;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  status: string;
  zone: number | null;
  zone_name: string;
  address_line: string;
  opens_at: string | null;
  closes_at: string | null;
}

export interface ProductListItem {
  id: number;
  name: string;
  slug: string;
  image_url: string;
  merchant_id: number;
  merchant_name: string;
  category_id: number | null;
  starting_price: string | null;
}

export interface ProductVariant {
  id: number;
  name: string;
  sku: string;
  price: string;
  is_active: boolean;
  in_stock: boolean;
  quantity_available: number;
}

export interface ProductDetail {
  id: number;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  merchant_id: number;
  merchant_name: string;
  variants: ProductVariant[];
}

export interface CartItem {
  id: number;
  product_id: number;
  product_name: string;
  product_image_url: string;
  variant_id: number;
  variant_name: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  is_available: boolean;
  price_changed: boolean;
}

export interface Cart {
  id: number;
  status: string;
  merchant_id: number | null;
  merchant_name: string;
  items: CartItem[];
  subtotal: string;
  total_quantity: number;
  distinct_item_count: number;
}

export interface CartConflictError {
  code: "CART_STORE_CONFLICT";
  message: string;
  current_merchant_id: number;
  requested_merchant_id: number;
}

export interface CartMergeSummary {
  merchant_id: number | null;
  merchant_name: string;
  item_count: number;
  total_quantity: number;
}

export interface CartMergeConflictPayload {
  code: "CART_MERGE_CONFLICT";
  message: string;
  user_cart: CartMergeSummary;
  guest_cart: CartMergeSummary;
}

export interface CartMergeAdjustedItem {
  variant_id: number;
  product_name: string;
  reason: "unavailable" | "stock_limit";
  requested_quantity?: number;
  kept_quantity: number;
}

export interface CartMergeResponse {
  merged: boolean;
  resolution: "merge" | "keep_user" | "replace_with_guest";
  adjusted_items: CartMergeAdjustedItem[];
  cart: Cart;
}

export interface UserProfile {
  id: number;
  phone_number: string;
  phone_verified: boolean;
  email_verified?: boolean;
  first_name: string;
  last_name: string;
  email: string;
}

export interface EmailOtpRequestResponse {
  email: string;
  expires_in_seconds: number;
  resend_cooldown_seconds: number;
  message: string;
}

export interface OtpRequestResponse {
  phone_number: string;
  expires_in_seconds: number;
  resend_cooldown_seconds: number;
  message: string;
}

export interface OtpVerifyResponse {
  access: string;
  refresh: string;
  is_new_user: boolean;
  user: UserProfile;
  has_guest_cart: boolean;
  guest_cart_item_count: number;
}

export type AddressLabel = "home" | "work" | "other";

export interface CustomerAddress {
  id: number;
  label: AddressLabel;
  address_line: string;
  landmark: string;
  city: string;
  pincode: string;
  latitude: string | null;
  longitude: string | null;
  zone: number | null;
  zone_name: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface AddressPayload {
  label: AddressLabel;
  address_line: string;
  landmark?: string;
  city: string;
  pincode: string;
  latitude?: string | null;
  longitude?: string | null;
  is_default?: boolean;
}

export interface ServiceZoneSummary {
  id: number;
  name: string;
  city: string;
}

export interface ZoneCheckResponse {
  serviceable: boolean;
  zone: ServiceZoneSummary | null;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type OrderStatus =
  | "payment_pending"
  | "placed"
  | "confirmed"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type PaymentMethod = "cod" | "online" | "cashfree";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export interface OrderItem {
  id: number;
  variant: number | null;
  product_name_snapshot: string;
  variant_name_snapshot: string;
  sku_snapshot: string;
  unit_price_snapshot: string;
  quantity: number;
  line_total: string;
}

export interface OrderStatusHistory {
  id: number;
  status: OrderStatus;
  note: string;
  changed_at: string;
}

export interface OrderPayment {
  id: number;
  amount: string;
  method: PaymentMethod;
  gateway: string;
  gateway_order_id: string;
  gateway_transaction_id: string;
  status: PaymentStatus;
  created_at: string;
}

export interface OrderSummary {
  id: number;
  order_number: string;
  merchant_name_snapshot: string;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  total_amount: string;
  item_count: number;
  total_quantity: number;
  created_at: string;
}

export interface OrderDetail {
  id: number;
  order_number: string;
  merchant: number;
  merchant_name_snapshot: string;
  store_latitude?: number | null;
  store_longitude?: number | null;
  rider_location?: { lat: number; lng: number; updated_at: string | null } | null;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  subtotal: string;
  delivery_fee: string;
  discount_amount?: string;
  coupon_code?: string;
  total_amount: string;
  address_label_snapshot: string;
  address_line_snapshot: string;
  landmark_snapshot: string;
  city_snapshot: string;
  pincode_snapshot: string;
  zone_name_snapshot: string;
  latitude_snapshot: string | null;
  longitude_snapshot: string | null;
  notes: string;
  total_quantity: number;
  items: OrderItem[];
  status_history: OrderStatusHistory[];
  payments: OrderPayment[];
  created_at: string;
  updated_at: string;
}

export interface OnlinePaymentSession {
  gateway: "cashfree";
  payment_session_id: string;
  cashfree_order_id: string;
  environment: "SANDBOX" | "PRODUCTION";
}

export interface PaymentStatusResponse {
  order_status: OrderStatus;
  payment_status: PaymentStatus;
  is_final: boolean;
}

export interface CheckoutPayload {
  address_id: number;
  payment_method: PaymentMethod;
  notes?: string;
  coupon_code?: string;
}
