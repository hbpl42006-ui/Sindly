import { apiClient } from "./client";
import { Merchant, Paginated, ProductListItem } from "../types";

export interface RecentSearchItem {
  id: number;
  query: string;
  updated_at: string;
}

export interface TrendingSearchItem {
  query: string;
  count: number;
}

export type SortOption = "relevance" | "price_asc" | "price_desc";

export async function searchProducts(params: {
  q?: string;
  category?: number | null;
  min_price?: string;
  max_price?: string;
  sort?: SortOption;
  in_stock_only?: boolean;
  page?: number;
}): Promise<Paginated<ProductListItem>> {
  const query: Record<string, string | number> = {};
  if (params.q) query.q = params.q;
  if (params.category) query.category = params.category;
  if (params.min_price) query.min_price = params.min_price;
  if (params.max_price) query.max_price = params.max_price;
  if (params.sort) query.sort = params.sort;
  if (params.in_stock_only) query.in_stock_only = "true";
  if (params.page) query.page = params.page;

  const { data } = await apiClient.get<Paginated<ProductListItem>>(
    "search/products/",
    { params: query }
  );
  return data;
}

export async function searchMerchants(q: string): Promise<Paginated<Merchant>> {
  const { data } = await apiClient.get<Paginated<Merchant>>("search/merchants/", {
    params: { q },
  });
  return data;
}

export async function fetchSuggestions(q: string): Promise<string[]> {
  if (!q.trim()) return [];
  const { data } = await apiClient.get<{ suggestions: string[] }>(
    "search/suggestions/",
    { params: { q } }
  );
  return data.suggestions;
}

export async function fetchRecentSearches(): Promise<RecentSearchItem[]> {
  const { data } = await apiClient.get<{ results: RecentSearchItem[] }>(
    "search/recent/"
  );
  return data.results;
}

export async function clearAllRecentSearches(): Promise<void> {
  await apiClient.delete("search/recent/");
}

export async function fetchTrendingSearches(): Promise<TrendingSearchItem[]> {
  const { data } = await apiClient.get<{ results: TrendingSearchItem[] }>(
    "search/trending/"
  );
  return data.results;
}
