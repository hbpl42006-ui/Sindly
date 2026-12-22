import type { MetadataRoute } from "next";
import { API_BASE, SITE_URL } from "@/lib/config";
import { AREAS, AREA_PATH } from "@/lib/areas";

// Rebuilt at most hourly; if the API is unreachable at build/revalidate time we still serve the static pages.
export const revalidate = 3600;

const MAX_URLS = 50000; // sitemap protocol limit per file

const STATIC: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
  { path: "", priority: 1, changeFrequency: "daily" },
  { path: "/search", priority: 0.6, changeFrequency: "daily" },
  { path: "/areas-we-serve", priority: 0.8, changeFrequency: "monthly" },
  ...AREAS.map((a) => ({ path: AREA_PATH(a.slug), priority: 0.8, changeFrequency: "monthly" as const })),
  { path: "/about", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
  { path: "/help", priority: 0.5, changeFrequency: "monthly" },
  { path: "/shipping", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.5, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.5, changeFrequency: "monthly" },
  { path: "/refund", priority: 0.5, changeFrequency: "monthly" },
];

/** Public catalog endpoint only lists active products of active merchants, so everything returned is live. */
async function liveProductIds(): Promise<number[]> {
  const ids: number[] = [];
  let url: string | null = `${API_BASE}products/`;
  try {
    for (let page = 0; url && page < 500 && ids.length < MAX_URLS; page++) {
      const res: Response = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(10000) });
      if (!res.ok) break;
      const data: { next?: string | null; results?: { id: number }[] } = await res.json();
      for (const p of data.results ?? []) ids.push(p.id);
      url = data.next ?? null;
    }
  } catch {
    /* API down: fall back to whatever we collected */
  }
  return ids;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = STATIC.map((s) => ({
    url: `${SITE_URL}${s.path}`, lastModified: now, changeFrequency: s.changeFrequency, priority: s.priority,
  }));
  const products: MetadataRoute.Sitemap = (await liveProductIds()).map((id) => ({
    url: `${SITE_URL}/product/${id}`, changeFrequency: "weekly", priority: 0.7,
  }));
  return [...pages, ...products].slice(0, MAX_URLS);
}
