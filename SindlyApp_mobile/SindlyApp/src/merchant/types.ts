export interface MerchantStaff {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: "owner" | "staff";
  merchant_id: number;
  merchant_name: string;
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
  quantity: number;
  unit_price_snapshot: string;
  line_total: string;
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
  notes: string;
  customer_phone: string;
  total_quantity: number;
  items: MerchantOrderItem[];
  created_at: string;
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
  quantity_available: number;
  is_in_stock: boolean;
}

export interface MerchantProduct {
  id: number;
  name: string;
  description: string;
  category: number | null;
  category_name: string;
  image_url: string;
  is_active: boolean;
  variants: MerchantVariant[];
}

export interface CategoryOption {
  id: number;
  name: string;
}
