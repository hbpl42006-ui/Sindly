import { apiClient } from "./client";
import { CheckoutPayload, OrderDetail, OrderSummary } from "../types";

export async function placeOrder(payload: CheckoutPayload): Promise<OrderDetail> {
  const { data } = await apiClient.post<OrderDetail>("checkout/", payload);
  return data;
}

export async function fetchOrders(): Promise<OrderSummary[]> {
  const { data } = await apiClient.get<OrderSummary[]>("orders/");
  return data;
}

export async function fetchOrderDetail(id: number): Promise<OrderDetail> {
  const { data } = await apiClient.get<OrderDetail>(`orders/${id}/`);
  return data;
}
