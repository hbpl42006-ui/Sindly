import { apiClient } from "./client";
import {
  AddressPayload,
  CustomerAddress,
  ZoneCheckResponse,
} from "../types";

export async function fetchAddresses(): Promise<CustomerAddress[]> {
  const { data } = await apiClient.get<CustomerAddress[]>("addresses/");
  return data;
}

export async function createAddress(
  payload: AddressPayload
): Promise<CustomerAddress> {
  const { data } = await apiClient.post<CustomerAddress>("addresses/", payload);
  return data;
}

export async function updateAddress(
  id: number,
  payload: Partial<AddressPayload>
): Promise<CustomerAddress> {
  const { data } = await apiClient.patch<CustomerAddress>(
    `addresses/${id}/`,
    payload
  );
  return data;
}

export async function deleteAddress(id: number): Promise<void> {
  await apiClient.delete(`addresses/${id}/`);
}

export async function setDefaultAddress(id: number): Promise<CustomerAddress> {
  const { data } = await apiClient.post<CustomerAddress>(
    `addresses/${id}/set-default/`
  );
  return data;
}

export async function checkServiceZone(
  pincode: string,
  latitude?: string | null,
  longitude?: string | null
): Promise<ZoneCheckResponse> {
  const params: Record<string, string> = {};
  if (pincode.trim()) params.pincode = pincode.trim();
  if (latitude && longitude) {
    params.lat = latitude.trim();
    params.lng = longitude.trim();
  }
  const { data } = await apiClient.get<ZoneCheckResponse>("service-zones/check/", {
    params,
  });
  return data;
}
