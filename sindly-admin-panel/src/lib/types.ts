export interface AdminUser {
  id: number;
  email: string;
  username: string;
  name: string;
}

export interface TopMerchant {
  id: number;
  name: string;
  status: string;
  orders_7d: number;
  revenue_7d: string;
}

export interface AdminDashboard {
  total_orders_today: number;
  total_revenue_today: string;
  total_active_merchants: number;
  total_active_riders: number;
  total_registered_customers: number;
  pending_orders_count: number;
  top_merchants: TopMerchant[];
}

export interface AdminMerchant {
  id: number;
  name: string;
  slug: string;
  status: "active" | "suspended" | "pending" | "closed";
  zone: number | null;
  zone_name: string;
  city: string;
  address_line: string;
  total_orders: number;
  total_revenue: string;
  created_at: string;
}

export interface AdminMerchantDetail extends AdminMerchant {
  staff: {
    id: number;
    username: string;
    email: string;
    name: string;
    role: string;
    is_active: boolean;
  }[];
  products: {
    id: number;
    name: string;
    category_name: string;
    is_active: boolean;
    variant_count: number;
  }[];
  recent_orders: AdminOrderSummary[];
}

export interface AdminRider {
  id: number;
  name: string;
  phone_number: string;
  vehicle_type: string;
  verification_status: "pending" | "approved" | "rejected";
  is_online: boolean;
  zone: number | null;
  zone_name: string;
  total_deliveries: number;
  last_location_at: string | null;
  created_at: string;
}

export interface AdminOrderSummary {
  id: number;
  order_number: string;
  merchant: number;
  merchant_name_snapshot: string;
  customer_phone: string;
  zone_name: string;
  status: string;
  payment_method: string;
  payment_status: string;
  total_amount: string;
  item_count: number;
  created_at: string;
}

export interface AdminOrderDetail extends AdminOrderSummary {
  subtotal: string;
  delivery_fee: string;
  address_label_snapshot: string;
  address_line_snapshot: string;
  landmark_snapshot: string;
  city_snapshot: string;
  pincode_snapshot: string;
  notes: string;
  items: {
    id: number;
    product_name_snapshot: string;
    variant_name_snapshot: string;
    unit_price_snapshot: string;
    quantity: number;
    line_total: string;
  }[];
  status_history: {
    id: number;
    status: string;
    note: string;
    changed_at: string;
  }[];
  assigned_rider: {
    assignment_id: number;
    assignment_status: string;
    rider_id: number;
    name: string;
    phone_number: string;
    vehicle_type: string;
  } | null;
}

export interface AdminCategory {
  id: number;
  name: string;
  slug: string;
  icon_url: string;
  sort_order: number;
  is_active: boolean;
  product_count: number;
}

export interface AdminZone {
  id: number;
  name: string;
  city: string;
  is_active: boolean;
  pincodes: string[];
}

export interface PlatformPoint {
  date: string;
  gmv: string;
  order_count: number;
  active_users: number;
}

export interface PlatformTrend {
  period: string;
  total_gmv: string;
  total_orders: number;
  unique_active_users: number;
  series: PlatformPoint[];
}

export interface LeaderboardRow {
  rank: number;
  merchant_id: number;
  merchant_name: string;
  revenue: string;
  order_count: number;
}

export interface RiderPerfRow {
  rider_id: number;
  rider_name: string;
  phone_number: string;
  delivery_count: number;
  avg_delivery_minutes: number | null;
}

export interface Retention {
  cohort_days: number;
  signups: number;
  placed_first_order: number;
  placed_second_order: number;
  first_order_rate: number;
  second_order_rate: number;
}

export interface Coupon {
  id: number;
  code: string;
  discount_type: "percentage" | "flat";
  discount_value: string;
  min_order_value: string;
  max_discount_cap: string | null;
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

export interface Announcement {
  id: number;
  title: string;
  message: string;
  image_url: string;
  target_audience: "all" | "specific_zone";
  zone: number | null;
  zone_name: string;
  valid_from: string;
  valid_until: string | null;
  is_active: boolean;
}

export type AnnouncementInput = Partial<
  Pick<Announcement, "title" | "message" | "image_url" | "target_audience" | "zone" | "valid_until" | "is_active">
>;
