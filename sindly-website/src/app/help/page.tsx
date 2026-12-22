import type { Metadata } from "next";
import Link from "next/link";
import { ContactTile, PillHeader } from "@/components/Info";
import { BUSINESS, FAQS, URLS } from "@/lib/content";

export const metadata: Metadata = {
  title: "Help & Support",
  description: "Call, WhatsApp or email Sindly support, and find answers to common questions about orders, payments and refunds.",
};

const QUICK: { label: string; hint: string; href: string; external?: boolean }[] = [
  { label: "Track order", hint: "See live status", href: "/orders" },
  { label: "Cancel order", hint: "Chat with us", href: URLS.whatsapp("Hi Sindly, I want to cancel my order. Order number: "), external: true },
  { label: "Refund status", hint: "How refunds work", href: "/refund" },
  { label: "Payment issue", hint: "Chat with us", href: URLS.whatsapp("Hi Sindly, I have a payment issue. Order number: "), external: true },
  { label: "Report a problem", hint: "Email us", href: URLS.mail("Problem with my Sindly order") },
  { label: "Rate us", hint: "Share feedback", href: URLS.mail("My feedback on Sindly") },
];

export default function Help() {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <div className="mx-auto max-w-4xl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <h1 className="text-4xl font-black tracking-tight">How can we help?</h1>
      <p className="mt-1 text-ink-soft">A real person from the Sindly team replies — usually within a few hours.</p>

      <section className="mt-8">
        <PillHeader>Get in touch</PillHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <ContactTile href={URLS.call} label="Call us" sub={BUSINESS.phoneDisplay} tint="#CFF3E2" icon="📞" />
          <ContactTile href={URLS.whatsapp()} label="WhatsApp" sub="Chat now" tint="#D7F5C9" icon="💬" external />
          <ContactTile href={URLS.mail()} label="Email" sub={BUSINESS.email} tint="#D6E6FF" icon="✉️" />
        </div>
      </section>

      <section className="mt-10">
        <PillHeader>Quick help</PillHeader>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {QUICK.map((q) =>
            q.external ? (
              <a key={q.label} href={q.href} target="_blank" rel="noopener noreferrer" className="rounded-2xl border border-l-4 border-line border-l-brand bg-white p-4 hover:shadow-raised">
                <span className="block font-bold">{q.label}</span>
                <span className="text-sm text-ink-soft">{q.hint}</span>
              </a>
            ) : q.href.startsWith("/") ? (
              <Link key={q.label} href={q.href} className="rounded-2xl border border-l-4 border-line border-l-brand bg-white p-4 hover:shadow-raised">
                <span className="block font-bold">{q.label}</span>
                <span className="text-sm text-ink-soft">{q.hint}</span>
              </Link>
            ) : (
              <a key={q.label} href={q.href} className="rounded-2xl border border-l-4 border-line border-l-brand bg-white p-4 hover:shadow-raised">
                <span className="block font-bold">{q.label}</span>
                <span className="text-sm text-ink-soft">{q.hint}</span>
              </a>
            )
          )}
        </div>
      </section>

      <section className="mt-10">
        <PillHeader>Common questions</PillHeader>
        <div className="space-y-2">
          {FAQS.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-line bg-white p-4 open:border-brand-ring open:bg-brand-soft">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                {f.q}
                <span className="text-xl text-brand transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <a href={URLS.whatsapp("Hi Sindly, I need help with ")} target="_blank" rel="noopener noreferrer" className="mt-10 flex items-center justify-between rounded-3xl bg-ink p-6 text-white hover:opacity-95">
        <span>
          <span className="block text-xl font-extrabold">Still stuck?</span>
          <span className="text-white/70">Chat with us on WhatsApp</span>
        </span>
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#7BE0A8] text-xl text-ink">💬</span>
      </a>
    </div>
  );
}
