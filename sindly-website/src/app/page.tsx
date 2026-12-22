"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Megaphone, ShieldCheck, Truck, Wallet, X } from "lucide-react";
import { CategoryCircle, MerchantCard, ProductCard, ProductGridSkeleton } from "@/components/cards";
import { EmptyState, ErrorState, SectionTitle, Skeleton } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { errMsg, fetchAnnouncements, fetchCategories, fetchMerchants, fetchProducts } from "@/lib/api";
import type { Announcement, Category, Merchant, ProductListItem } from "@/lib/types";

export default function HomePage() {
  const { user } = useAuth();
  const [cats, setCats] = useState<Category[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [error, setError] = useState("");
  const [productsLoading, setProductsLoading] = useState(false);
  const [anns, setAnns] = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<number[]>([]);
  const [slide, setSlide] = useState(0);
  const carousel = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    fetchAnnouncements().then(setAnns).catch(() => setAnns([]));
  }, []);

  const load = useCallback(async (category: number | null) => {
    const initial = first.current;
    first.current = false;
    if (!initial) setProductsLoading(true);
    try {
      const [c, m, p] = await Promise.all([
        initial ? fetchCategories() : Promise.resolve(null),
        initial ? fetchMerchants() : Promise.resolve(null),
        fetchProducts(category ? { category } : undefined),
      ]);
      if (c) setCats(c);
      if (m) setMerchants(m);
      setProducts(p);
      setState("ok");
    } catch (e) {
      setError(errMsg(e, "Couldn't load Sindly."));
      setState("error");
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    load(active);
  }, [active, load]);

  const catName = new Map(cats.map((c) => [c.id, c.name]));
  const slides = [{ key: "hero" as const }, ...anns.filter((a) => !dismissed.includes(a.id)).map((a) => ({ key: `a${a.id}` as const, a }))];

  if (state === "error") return <ErrorState message={error} onRetry={() => load(active)} />;

  return (
    <div className="space-y-12">
      {/* Promo carousel: brand hero + active announcements */}
      <section className="reveal">
        <div
          ref={carousel}
          onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-3xl"
        >
          {slides.map((s) => (
            <div key={s.key} className="w-full shrink-0 snap-center">
              {"a" in s ? (
                <div className="relative flex min-h-36 items-center gap-4 rounded-3xl border border-brand-ring bg-brand-soft p-6 md:min-h-44 md:p-8">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-brand"><Megaphone size={22} /></span>
                  <div className="pr-8">
                    <p className="text-lg font-bold">{s.a.title}</p>
                    <p className="text-sm text-ink-soft">{s.a.message}</p>
                  </div>
                  <button aria-label="Dismiss" onClick={() => setDismissed((d) => [...d, s.a.id])} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-white">
                    <X size={18} />
                  </button>
                </div>
              ) : (
                <div
                  className="relative flex min-h-48 flex-col justify-center overflow-hidden rounded-3xl p-6 text-white shadow-raised md:min-h-64 md:p-12"
                  style={{
                    background:
                      "radial-gradient(120% 140% at 100% 0%, #ffb27a 0%, rgba(255,178,122,0) 55%), radial-gradient(90% 120% at 0% 100%, #d94f00 0%, rgba(217,79,0,0) 60%), linear-gradient(135deg, #ff7a2e, #ff6a1a 55%, #f25c05)",
                  }}
                >
                  {/* soft decorative shapes + dot pattern */}
                  <span className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/15" />
                  <span className="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-white/10" />
                  <span
                    className="pointer-events-none absolute inset-0 opacity-30"
                    style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.55) 1px, transparent 1.4px)", backgroundSize: "22px 22px", maskImage: "linear-gradient(100deg, transparent 35%, #000 100%)", WebkitMaskImage: "linear-gradient(100deg, transparent 35%, #000 100%)" }}
                  />
                  <span className="relative mb-4 inline-flex w-fit items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-ink shadow-card">
                    <span className="live-dot h-2 w-2 rounded-full bg-success" /> Live · Express 20–30 min
                  </span>
                  <h1 className="relative text-4xl font-black tracking-tight md:text-5xl">{user?.first_name ? `Namaste, ${user.first_name}!` : "Namaste!"}</h1>
                  <p className="relative mt-2 max-w-xl text-base text-white/90 md:text-lg">Fresh groceries, snacks &amp; daily essentials from stores near you.</p>
                  <a
                    href="#products"
                    className="press relative mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-extrabold text-brand-dark shadow-raised transition hover:gap-3 hover:bg-brand-soft"
                  >
                    Start shopping <ArrowRight size={18} />
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
        {slides.length > 1 && (
          <div className="mt-3 flex justify-center gap-1.5">
            {slides.map((s, i) => (
              <button
                key={s.key}
                aria-label={`Slide ${i + 1}`}
                onClick={() => carousel.current?.scrollTo({ left: i * carousel.current.clientWidth, behavior: "smooth" })}
                className={`h-1.5 rounded-full transition-all ${i === slide ? "w-5 bg-brand" : "w-1.5 bg-line"}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Trust strip */}
      <section className="reveal grid grid-cols-3 gap-2 sm:gap-4" style={{ animationDelay: "80ms" }}>
        {[
          { icon: Truck, t: "Fast delivery", d: "From stores near you" },
          { icon: Wallet, t: "Pay your way", d: "COD or online" },
          { icon: ShieldCheck, t: "Honest prices", d: "No hidden charges" },
        ].map(({ icon: I, t, d }) => (
          <div key={t} className="flex flex-col items-center gap-1 rounded-2xl border border-black/[0.04] bg-white p-3 text-center shadow-card sm:flex-row sm:gap-3 sm:p-4 sm:text-left">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"><I size={20} /></span>
            <span><span className="block text-xs font-bold sm:text-sm">{t}</span><span className="hidden text-xs text-ink-soft sm:block">{d}</span></span>
          </div>
        ))}
      </section>

      {/* Categories */}
      <section className="reveal" style={{ animationDelay: "140ms" }}>
        <SectionTitle>Shop by category</SectionTitle>
        {state === "loading" ? (
          <div className="flex gap-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 w-16 !rounded-full" />)}</div>
        ) : (
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-3 pt-2">
            <CategoryCircle label="All" index={0} active={active === null} onClick={() => setActive(null)} />
            {cats.map((c, i) => <CategoryCircle key={c.id} label={c.name} index={i + 1} active={active === c.id} onClick={() => setActive(c.id)} />)}
          </div>
        )}
      </section>

      {/* Nearby stores */}
      <section className="reveal" style={{ animationDelay: "200ms" }}>
        <SectionTitle aside={state === "ok" ? <span className="rounded-full bg-success-soft px-3 py-1 text-xs font-bold text-success">{merchants.length} open</span> : undefined}>Nearby stores</SectionTitle>
        {state === "loading" ? (
          <div className="flex gap-4"><Skeleton className="h-44 w-72 !rounded-3xl" /><Skeleton className="h-44 w-72 !rounded-3xl" /></div>
        ) : merchants.length === 0 ? (
          <p className="rounded-card bg-white p-5 text-sm text-ink-soft shadow-card">No stores are open in your area right now. Please check back soon.</p>
        ) : (
          <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-5 pt-1">
            {merchants.map((m) => (
              <MerchantCard key={m.id} m={m} onClick={() => { setActive(null); document.getElementById("products")?.scrollIntoView({ behavior: "smooth" }); }} />
            ))}
          </div>
        )}
      </section>

      {/* Popular products */}
      <section id="products" className="reveal scroll-mt-28" style={{ animationDelay: "260ms" }}>
        <SectionTitle aside={state === "ok" ? <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-dark">{products.length} items</span> : undefined}>Popular products</SectionTitle>
        {state === "loading" || productsLoading ? (
          <ProductGridSkeleton />
        ) : products.length === 0 ? (
          <EmptyState icon={<span className="text-4xl">🧺</span>} title="No products here yet" text="Try another category." />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
            {products.map((p) => <ProductCard key={p.id} p={p} category={catName.get(p.category_id ?? -1)} />)}
          </div>
        )}
      </section>
    </div>
  );
}
