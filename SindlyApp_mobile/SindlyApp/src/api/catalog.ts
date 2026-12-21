import { apiClient } from "./client";
import {
  Category,
  Merchant,
  Paginated,
  ProductDetail,
  ProductListItem,
} from "../types";

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await apiClient.get<Paginated<Category>>("categories/");
  return data.results;
}

export async function fetchMerchants(): Promise<Merchant[]> {
  const { data } = await apiClient.get<Paginated<Merchant>>("merchants/");
  return data.results;
}

export async function fetchProducts(params?: {
  merchant?: number;
  category?: number;
}): Promise<ProductListItem[]> {
  const { data } = await apiClient.get<Paginated<ProductListItem>>("products/", {
    params,
  });
  return data.results;
}

export async function fetchProductDetail(id: number): Promise<ProductDetail> {
  const { data } = await apiClient.get<ProductDetail>(`products/${id}/`);
  return data;
}
