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
  const desc = p.description?.slice(0, 160) || `Buy ${p.name} from ${p.merchant_name} on Sindly.`;
  return {
    title: p.name,
    description: desc,
    alternates: { canonical: `${SITE_URL}/product/${id}` },
    openGraph: { title: p.name, description: desc, url: `${SITE_URL}/product/${id}`, type: "website", images: p.image_url ? [p.image_url] : ["/logo.png"] },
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
