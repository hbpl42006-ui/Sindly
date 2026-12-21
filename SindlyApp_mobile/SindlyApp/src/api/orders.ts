import { apiClient } from "./client";
import { CheckoutPayload, OnlinePaymentSession, OrderDetail, OrderSummary, PaymentStatusResponse } from "../types";

export async function placeOrder(payload: CheckoutPayload): Promise<OrderDetail & { online_payment?: OnlinePaymentSession }> {
  const { data } = await apiClient.post<OrderDetail & { online_payment?: OnlinePaymentSession }>("checkout/", payload);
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

export async function fetchPaymentStatus(id: number): Promise<PaymentStatusResponse> {
  const { data } = await apiClient.get<PaymentStatusResponse>(`orders/${id}/payment-status/`);
  return data;
}
