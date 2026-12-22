import type { Metadata } from "next";
import Link from "next/link";
import { AREAS, AREA_PATH } from "@/lib/areas";
import { SITE_URL } from "@/lib/config";

const description = "Sindly delivers groceries and daily essentials in Tamkuhi Raj, Kasia, Fazilnagar, Tamkuhi Road, Samahur Bazar and Patherwa in Kushinagar district, UP.";
export const metadata: Metadata = {
  title: "Areas We Serve - Grocery Delivery in Kushinagar District", description,
  alternates: { canonical: `${SITE_URL}/areas-we-serve` },
  openGraph: { title: "Areas We Serve - Sindly", description, url: `${SITE_URL}/areas-we-serve`, type: "website", images: ["/logo.png"] },
};
export default function Areas() {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-black sm:text-4xl">Areas We Serve</h1>
      <p className="mt-3 text-ink-soft">{description}</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {AREAS.map((a) => (
          <li key={a.slug}>
            <Link href={AREA_PATH(a.slug)} className="block rounded-2xl border border-line p-4 hover:border-brand">
              <span className="font-extrabold">Grocery delivery in {a.name}</span>
              <span className="mt-1 block text-sm text-ink-soft">{a.intro.slice(0, 110).trim()}…</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
