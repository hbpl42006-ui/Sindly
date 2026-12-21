"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Megaphone, X, Zap } from "lucide-react";
import { CategoryCircle, MerchantCard, ProductCard, ProductGridSkeleton } from "@/components/cards";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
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

  const slides = [{ key: "hero" as const }, ...anns.filter((a) => !dismissed.includes(a.id)).map((a) => ({ key: `a${a.id}` as const, a }))];

  if (state === "error") return <ErrorState message={error} onRetry={() => load(active)} />;

  return (
    <div className="space-y-8">
      {/* Promo carousel: brand hero + active announcements */}
      <section>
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
                <div className="flex min-h-36 flex-col justify-center rounded-3xl bg-brand p-6 text-white shadow-raised md:min-h-44 md:p-10">
                  <span className="mb-3 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-brand-dark"><Zap size={13} /> Express · 20–30 min</span>
                  <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{user?.first_name ? `Namaste, ${user.first_name}!` : "Namaste!"}</h1>
                  <p className="mt-1 max-w-xl text-sm text-white/90 md:text-base">Fresh groceries, snacks &amp; daily essentials from stores near you.</p>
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

      {/* Categories */}
      <section>
        <h2 className="mb-3 text-xl font-extrabold">Shop by category</h2>
        {state === "loading" ? (
          <div className="flex gap-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 w-16 !rounded-full" />)}</div>
        ) : (
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            <CategoryCircle label="All" index={0} active={active === null} onClick={() => setActive(null)} />
            {cats.map((c, i) => <CategoryCircle key={c.id} label={c.name} index={i + 1} active={active === c.id} onClick={() => setActive(c.id)} />)}
          </div>
        )}
      </section>

      {/* Nearby stores */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xl font-extrabold">Nearby stores</h2>
          {state === "ok" && <span className="text-xs font-semibold text-muted">{merchants.length} open</span>}
        </div>
        {state === "loading" ? (
          <div className="flex gap-4"><Skeleton className="h-44 w-72 !rounded-3xl" /><Skeleton className="h-44 w-72 !rounded-3xl" /></div>
        ) : merchants.length === 0 ? (
          <p className="rounded-card bg-white p-5 text-sm text-ink-soft shadow-card">No stores are open in your area right now. Please check back soon.</p>
        ) : (
          <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-3">
            {merchants.map((m) => (
              <MerchantCard key={m.id} m={m} onClick={() => { setActive(null); document.getElementById("products")?.scrollIntoView({ behavior: "smooth" }); }} />
            ))}
          </div>
        )}
      </section>

      {/* Popular products */}
      <section id="products" className="scroll-mt-28">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xl font-extrabold">Popular products</h2>
          {state === "ok" && <span className="text-xs font-semibold text-muted">{products.length} items</span>}
        </div>
        {state === "loading" || productsLoading ? (
          <ProductGridSkeleton />
        ) : products.length === 0 ? (
          <EmptyState icon={<span className="text-4xl">🧺</span>} title="No products here yet" text="Try another category." />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {products.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
      </section>
    </div>
  );
}
