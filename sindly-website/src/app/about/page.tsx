import type { Metadata } from "next";
import { ContactTile, PillHeader } from "@/components/Info";
import { BUSINESS, CATEGORY_GROUPS, HOW_IT_WORKS, MISSION, URLS, WHY_SINDLY } from "@/lib/content";

export const metadata: Metadata = {
  title: "About Sindly",
  description: "Sindly brings groceries and everyday essentials from neighbourhood stores in Tamkuhi Raj and Kushinagar to your door.",
};

export default function About() {
  return (
    <div className="mx-auto max-w-4xl">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[2rem] bg-[#FFF3EA] px-6 py-12 sm:px-12 sm:py-16">
        <div className="absolute -right-12 -top-10 h-52 w-52 rounded-full bg-[#FFD9C2]" />
        <div className="absolute -bottom-8 right-14 h-24 w-24 rounded-full bg-brand" />
        <p className="relative text-xs font-bold tracking-[0.25em] text-brand-dark">ABOUT US</p>
        <h1 className="relative mt-2 text-6xl font-black tracking-tight sm:text-7xl">Sindly</h1>
        <p className="relative mt-1 text-2xl font-extrabold text-brand">{BUSINESS.tagline}</p>
        <p className="relative mt-4 max-w-md text-ink-soft">
          Hyperlocal delivery of groceries and everyday essentials, from stores in {BUSINESS.cities}.
        </p>
      </section>

      {/* Story */}
      <section className="mt-12">
        <PillHeader>Our story</PillHeader>
        <blockquote className="border-l-4 border-brand pl-4 text-lg font-semibold leading-relaxed sm:text-xl">{MISSION}</blockquote>
        <p className="mt-4 leading-relaxed text-ink-soft">
          Sindly began in {BUSINESS.location.split(",")[0]} with a simple belief: the best store for your order is usually the one nearest to you.
          We started in Tamkuhi Raj and Kushinagar and are growing one neighbourhood at a time.
        </p>
      </section>

      {/* What we deliver */}
      <section className="mt-12">
        <PillHeader>What we deliver</PillHeader>
        <div className="grid gap-6 sm:grid-cols-3">
          {CATEGORY_GROUPS.map((g) => (
            <div key={g.title}>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-soft">{g.title}</h3>
              <div className="flex flex-wrap gap-2">
                {g.items.map((i) => (
                  <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                    {i}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mt-12">
        <PillHeader>How it works</PillHeader>
        <ol className="ml-1">
          {HOW_IT_WORKS.map((st, i) => (
            <li key={st.title} className="relative flex gap-4 pb-6 last:pb-0">
              {i < HOW_IT_WORKS.length - 1 && <span className="absolute left-[15px] top-9 h-[calc(100%-2.25rem)] w-0.5 bg-brand-ring" />}
              <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white">{i + 1}</span>
              <div>
                <h3 className="font-bold">{st.title}</h3>
                <p className="text-ink-soft">{st.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Why Sindly */}
      <section className="mt-12">
        <PillHeader>Why Sindly</PillHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-[1.75rem] bg-brand p-7 text-white sm:col-span-2">
            <h3 className="text-xl font-extrabold">{WHY_SINDLY[0].title}</h3>
            <p className="mt-1 text-white/90">{WHY_SINDLY[0].text}</p>
          </div>
          {[WHY_SINDLY[1], WHY_SINDLY[2]].map((w) => (
            <div key={w.title} className="rounded-3xl border border-line bg-white p-6">
              <h3 className="font-bold">{w.title}</h3>
              <p className="mt-1 text-ink-soft">{w.text}</p>
            </div>
          ))}
          <div className="rounded-3xl bg-ink p-6 text-white sm:col-span-2">
            <h3 className="font-bold">{WHY_SINDLY[3].title}</h3>
            <p className="mt-1 text-white/70">{WHY_SINDLY[3].text}</p>
          </div>
        </div>
      </section>

      {/* Get in touch */}
      <section className="mt-12">
        <PillHeader>Get in touch</PillHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <ContactTile href={URLS.call} label="Call us" sub={BUSINESS.phoneDisplay} tint="#CFF3E2" icon="📞" />
          <ContactTile href={URLS.whatsapp()} label="WhatsApp" sub={BUSINESS.whatsappDisplay} tint="#D7F5C9" icon="💬" external />
          <ContactTile href={URLS.mail()} label="Email" sub={BUSINESS.email} tint="#D6E6FF" icon="✉️" />
        </div>
        <ul className="mt-5 space-y-2 text-ink-soft">
          <li>🌐 <a className="font-semibold text-brand" href={BUSINESS.websiteUrl}>{BUSINESS.website}</a></li>
          <li>📍 {BUSINESS.location}</li>
        </ul>
        <p className="mt-8 text-center text-xs text-muted">Made with care in Uttar Pradesh, India</p>
      </section>
    </div>
  );
}
