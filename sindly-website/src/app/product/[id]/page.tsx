import type { Metadata } from "next";
import { API_BASE, SITE_URL } from "@/lib/config";
import type { ProductDetail } from "@/lib/types";
import { ProductView } from "./ProductView";

async function load(id: string): Promise<ProductDetail | null> {
  try {
    const res = await fetch(`${API_BASE}products/${id}/`, { next: { revalidate: 120 } });
    return res.ok ? ((await res.json()) as ProductDetail) : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await load(id);
  if (!p) return { title: "Product" };
  const prices = p.variants.filter((v) => v.is_active).map((v) => Number(v.price)).filter((n) => !isNaN(n));
  const from = prices.length ? ` from Rs ${Math.min(...prices)}` : "";
  const desc = `Buy ${p.name}${from} from ${p.merchant_name} on Sindly. ${p.description || ""}`.trim().slice(0, 160);
  return {
    title: { absolute: `${p.name} - Buy Online | Sindly` },
    description: desc,
    alternates: { canonical: `${SITE_URL}/product/${id}` },
    openGraph: { title: p.name, description: desc, url: `${SITE_URL}/product/${id}`, type: "website", images: p.image_url ? [p.image_url] : ["/logo.png"] },
    twitter: { card: "summary_large_image", title: p.name, description: desc, images: p.image_url ? [p.image_url] : ["/logo.png"] },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await load(id);
  const ld = p && {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description || undefined,
    image: p.image_url || undefined,
    url: `${SITE_URL}/product/${id}`,
    brand: { "@type": "Brand", name: p.merchant_name },
    offers: p.variants.filter((v) => v.is_active).map((v) => ({
      "@type": "Offer", priceCurrency: "INR", price: v.price,
      availability: v.in_stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    })),
  };
  return (
    <>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />}
      <ProductView id={Number(id)} />
    </>
  );
}
