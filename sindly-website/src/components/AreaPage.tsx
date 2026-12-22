import Link from "next/link";
import type { Metadata } from "next";
import { AREAS, AREA_PATH, type Area } from "@/lib/areas";
import { BUSINESS, CATEGORY_GROUPS, URLS } from "@/lib/content";
import { SITE_URL } from "@/lib/config";

export function areaMetadata(slug: string): Metadata {
  const a = AREAS.find((x) => x.slug === slug)!;
  const title = `Grocery & Daily Essentials Delivery in ${a.name} - Sindly`;
  const description = `Order groceries, dairy, snacks and daily essentials online in ${a.name}, Kushinagar. Fast 20-30 min delivery from local stores. Pay online or cash on delivery.`;
  const url = `${SITE_URL}${AREA_PATH(slug)}`;
  return {
    title: { absolute: title }, description, alternates: { canonical: url },
    openGraph: { type: "website", title, description, url, siteName: "Sindly", images: ["/logo.png"] },
    twitter: { card: "summary_large_image", title, description, images: ["/logo.png"] },
  };
}

export function AreaPage({ area }: { area: Area }) {
  const ld = {
    "@context": "https://schema.org", "@type": "Service", name: `Grocery delivery in ${area.name}`,
    provider: { "@type": "Organization", name: "Sindly", url: SITE_URL },
    areaServed: { "@type": "Place", name: `${area.name}, Kushinagar, Uttar Pradesh` },
    url: `${SITE_URL}${AREA_PATH(area.slug)}`,
  };
  const others = AREAS.filter((a) => a.slug !== area.slug);
  return (
    <div className="mx-auto max-w-4xl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="rounded-[2rem] bg-[#FFF3EA] px-6 py-10 sm:px-12 sm:py-14">
        <p className="text-xs font-bold tracking-[0.25em] text-brand-dark">{area.name.toUpperCase()} · KUSHINAGAR, UP</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-5xl">Grocery Delivery in {area.name} | Sindly</h1>
        <p className="mt-2 text-lg font-bold text-brand">{area.headline}</p>
        <p className="mt-4 max-w-2xl text-ink-soft">{area.intro}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="rounded-full bg-brand px-6 py-3 font-bold text-white">Order Now</Link>
          <a href={URLS.whatsapp(`Hi Sindly, I want to order in ${area.name}.`)} className="rounded-full border border-brand px-6 py-3 font-bold text-brand-dark">WhatsApp us</a>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">Why order from Sindly in {area.name}</h2>
        <p className="mt-3 leading-relaxed text-ink-soft">{area.local}</p>
        {area.landmark && <p className="mt-3 text-sm text-ink-soft">Area: {area.landmark}.</p>}
        <ul className="mt-4 list-disc space-y-1.5 pl-5">
          {area.points.map((p) => <li key={p}>{p}</li>)}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">What you can order</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {CATEGORY_GROUPS.map((g) => (
            <div key={g.title} className="rounded-2xl border border-line p-4">
              <h3 className="font-bold">{g.title}</h3>
              <p className="mt-1 text-sm text-ink-soft">{g.items.join(", ")}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-ink-soft">
          Which stores and items you see depends on the address you add. Questions? Call {BUSINESS.phoneDisplay} or see <Link className="underline" href="/help">Help &amp; Support</Link>.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-extrabold">Other areas we serve</h2>
        <p className="mt-2 flex flex-wrap gap-2">
          {others.map((o) => <Link key={o.slug} href={AREA_PATH(o.slug)} className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold hover:border-brand">{o.name}</Link>)}
          <Link href="/areas-we-serve" className="rounded-full bg-brand/10 px-3 py-1.5 text-sm font-semibold text-brand-dark">All areas</Link>
        </p>
      </section>
    </div>
  );
}
