export interface MerchantStaff {
  id: number;
  user_id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: "owner" | "staff";
  merchant_id: number;
  merchant_name: string;
  is_active: boolean;
}

export type OrderStatus =
  | "placed"
  | "confirmed"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export interface MerchantOrderItem {
  id: number;
  product_name_snapshot: string;
  variant_name_snapshot: string;
  sku_snapshot: string;
  unit_price_snapshot: string;
  quantity: number;
  line_total: string;
}

export interface MerchantOrderHistory {
  id: number;
  status: OrderStatus;
  note: string;
  changed_at: string;
}

export interface MerchantOrder {
  id: number;
  order_number: string;
  status: OrderStatus;
  allowed_next_statuses: OrderStatus[];
  payment_method: string;
  payment_status: string;
  subtotal: string;
  delivery_fee: string;
  total_amount: string;
  address_label_snapshot: string;
  address_line_snapshot: string;
  landmark_snapshot: string;
  city_snapshot: string;
  pincode_snapshot: string;
  zone_name_snapshot: string;
  notes: string;
  customer_phone: string;
  total_quantity: number;
  items: MerchantOrderItem[];
  status_history: MerchantOrderHistory[];
  created_at: string;
  updated_at: string;
}

export interface MerchantDashboard {
  merchant_name: string;
  today_orders_count: number;
  pending_orders_count: number;
  total_orders_count: number;
  total_revenue: string;
  low_stock_count: number;
  product_count: number;
  recent_orders: MerchantOrder[];
}

export interface MerchantVariant {
  id: number;
  name: string;
  sku: string;
  price: string;
  is_active: boolean;
  sort_order: number;
  quantity_available: number;
  is_in_stock: boolean;
}

export interface MerchantProduct {
  id: number;
  name: string;
  slug: string;
  description: string;
  category: number | null;
  category_name: string;
  image_url: string;
  is_active: boolean;
  variants: MerchantVariant[];
  created_at: string;
  updated_at: string;
}

export interface CategoryOption {
  id: number;
  name: string;
}

export interface SalesPoint {
  date: string;
  revenue: string;
  order_count: number;
}

export interface SalesTrend {
  period: string;
  total_revenue: string;
  total_orders: number;
  series: SalesPoint[];
}

export interface TopProduct {
  product_name: string;
  quantity_sold: number;
  revenue: string;
}

export interface PeakHours {
  period: string;
  by_hour: { hour: number; order_count: number }[];
  by_day_of_week: { day_of_week: number; day: string; order_count: number }[];
  heatmap: { day_of_week: number; day: string; hour: number; order_count: number }[];
}

export interface CustomerInsights {
  total_customers: number;
  repeat_customers: number;
  repeat_customer_percentage: number;
  average_order_value: string;
  last_30_days: { new_customers: number; returning_customers: number };
}

export interface Coupon {
  id: number;
  code: string;
  discount_type: "percentage" | "flat";
  discount_value: string;
  min_order_value: string;
  max_discount_cap: string | null;
  valid_from: string;
  valid_until: string | null;
  usage_limit_per_user: number;
  total_usage_limit: number | null;
  is_active: boolean;
  usage_count: number;
}

export interface CouponInput {
  code: string;
  discount_type: "percentage" | "flat";
  discount_value: string;
  min_order_value: string;
  max_discount_cap: string | null;
  valid_until: string | null;
  usage_limit_per_user: number;
  total_usage_limit: number | null;
}
