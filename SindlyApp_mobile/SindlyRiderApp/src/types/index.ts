export interface RiderProfile {
  id: number;
  name: string;
  phone_number: string;
  vehicle_type: string;
  verification_status: string;
  is_online: boolean;
  zone: number | null;
  zone_name: string;
  last_latitude: string | null;
  last_longitude: string | null;
  last_location_at: string | null;
}

export type AssignmentStatus =
  | "assigned"
  | "accepted"
  | "picked_up"
  | "delivered"
  | "rejected"
  | "reassigned";

export interface DeliveryAssignment {
  id: number;
  status: AssignmentStatus;
  assigned_at: string;
  accepted_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  order_id: number;
  order_number: string;
  order_status: string;
  payment_method: string;
  payment_status: string;
  total_amount: string;
  items_count: number;
  merchant_name: string;
  merchant_address: string;
  merchant_latitude: string | null;
  merchant_longitude: string | null;
  customer_address: string;
  customer_phone: string;
  customer_latitude: string | null;
  customer_longitude: string | null;
  distance_km: number | null;
  rider_earning: string;
}
