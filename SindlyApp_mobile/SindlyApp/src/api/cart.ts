import axios from "axios";
import { apiClient } from "./client";
import {
  Cart,
  CartConflictError,
  CartMergeConflictPayload,
  CartMergeResponse,
} from "../types";

export class CartStoreConflictError extends Error {
  conflict: CartConflictError;
  constructor(conflict: CartConflictError) {
    super(conflict.message);
    this.conflict = conflict;
  }
}

export class CartMergeConflictError extends Error {
  conflict: CartMergeConflictPayload;
  constructor(conflict: CartMergeConflictPayload) {
    super(conflict.message);
    this.conflict = conflict;
  }
}

function isAxios409(error: unknown): error is { response: { data: CartConflictError } } {
  return (
    axios.isAxiosError(error) &&
    error.response?.status === 409 &&
    error.response?.data?.code === "CART_STORE_CONFLICT"
  );
}

function isMerge409(
  error: unknown
): error is { response: { data: CartMergeConflictPayload } } {
  return (
    axios.isAxiosError(error) &&
    error.response?.status === 409 &&
    error.response?.data?.code === "CART_MERGE_CONFLICT"
  );
}

export async function fetchCart(): Promise<Cart> {
  const { data } = await apiClient.get<Cart>("cart/");
  return data;
}

export async function addCartItem(
  variantId: number,
  quantity: number
): Promise<Cart> {
  try {
    const { data } = await apiClient.post<Cart>("cart/items/", {
      variant_id: variantId,
      quantity,
    });
    return data;
  } catch (error) {
    if (isAxios409(error)) {
      throw new CartStoreConflictError(error.response.data);
    }
    throw error;
  }
}

export async function replaceStoreAndAdd(
  variantId: number,
  quantity: number
): Promise<Cart> {
  const { data } = await apiClient.post<Cart>("cart/replace-store/", {
    variant_id: variantId,
    quantity,
  });
  return data;
}

export async function updateCartItem(
  itemId: number,
  quantity: number
): Promise<Cart> {
  const { data } = await apiClient.patch<Cart>(`cart/items/${itemId}/`, {
    quantity,
  });
  return data;
}

export async function removeCartItem(itemId: number): Promise<Cart> {
  const { data } = await apiClient.delete<Cart>(`cart/items/${itemId}/`);
  return data;
}

export async function clearCart(): Promise<Cart> {
  const { data } = await apiClient.delete<Cart>("cart/");
  return data;
}

export async function mergeGuestCart(
  guestId: string | null,
  resolution: "merge" | "keep_user" | "replace_with_guest" = "merge"
): Promise<CartMergeResponse> {
  try {
    const body: Record<string, string> = { resolution };
    if (guestId) {
      body.guest_id = guestId;
    }
    const { data } = await apiClient.post<CartMergeResponse>("cart/merge/", body);
    return data;
  } catch (error) {
    if (isMerge409(error)) {
      throw new CartMergeConflictError(error.response.data);
    }
    throw error;
  }
}
