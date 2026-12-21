"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Clock, Search as SearchIcon, X } from "lucide-react";
import { MerchantCard, ProductCard, ProductGridSkeleton, emojiFor } from "@/components/cards";
import { useAuth } from "@/context/AuthContext";
import {
  clearRecentSearches, fetchCategories, fetchRecentSearches, fetchSuggestions, fetchTrendingSearches,
  searchMerchants, searchProducts,
} from "@/lib/api";
import type { Category, Merchant, ProductListItem, RecentSearchItem, SortOption, TrendingSearchItem } from "@/lib/types";

const SORTS: { key: SortOption; label: string }[] = [
  { key: "relevance", label: "Relevance" },
  { key: "price_asc", label: "Price: low to high" },
  { key: "price_desc", label: "Price: high to low" },
];
const pill = (on: boolean) =>
  `tap inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`;

export function SearchView() {
  const router = useRouter();
  const sp = useSearchParams();
  const urlQ = sp.get("q") ?? "";
  const { user } = useAuth();
  const [query, setQuery] = useState(urlQ);
  const [submitted, setSubmitted] = useState(urlQ);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recent, setRecent] = useState<RecentSearchItem[]>([]);
  const [trending, setTrending] = useState<TrendingSearchItem[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [category, setCategory] = useState<number | null>(null);
  const [sort, setSort] = useState<SortOption>("relevance");
  const [maxPrice, setMaxPrice] = useState("");
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchCategories().then(setCats).catch(() => {});
    fetchTrendingSearches().then(setTrending).catch(() => {});
  }, []);
  useEffect(() => {
    if (user) fetchRecentSearches().then(setRecent).catch(() => {});
    else setRecent([]);
  }, [user]);

  // debounced autocomplete
  useEffect(() => {
    const t = query.trim();
    if (!t || t === submitted) return setSuggestions([]);
    const id = setTimeout(() => fetchSuggestions(t).then(setSuggestions).catch(() => setSuggestions([])), 300);
    return () => clearTimeout(id);
  }, [query, submitted]);

  const run = useCallback(async (q: string, o: { category?: number | null; sort?: SortOption; maxPrice?: string } = {}) => {
    const clean = q.trim();
    setSubmitted(clean);
    setSuggestions([]);
    setLoading(true);
    setError("");
    try {
      const [p, m] = await Promise.all([
        searchProducts({ q: clean, category: o.category !== undefined ? o.category : category, sort: o.sort ?? sort, max_price: (o.maxPrice ?? maxPrice).trim() || undefined }),
        clean ? searchMerchants(clean) : Promise.resolve({ results: [] as Merchant[] }),
      ]);
      setProducts(p.results);
      setMerchants(m.results);
      if (clean && user) fetchRecentSearches().then(setRecent).catch(() => {});
    } catch {
      setError("Search failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [category, sort, maxPrice, user]);

  // honour ?q= from the header search box / links
  useEffect(() => {
    setQuery(urlQ);
    if (urlQ) run(urlQ);
    else { setSubmitted(""); setProducts([]); setMerchants([]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQ]);

  const go = (q: string) => { setQuery(q); router.push(`/search?q=${encodeURIComponent(q)}`); if (q === urlQ) run(q); };
  const showDiscovery = !submitted && !loading && products.length === 0;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="relative">
        <form onSubmit={(e) => { e.preventDefault(); query.trim() ? go(query.trim()) : run(""); }} className="flex h-12 items-center gap-2 rounded-full bg-[#f4f1ee] px-4">
          <SearchIcon size={18} className="text-muted" />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for groceries, snacks..." className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" aria-label="Search" />
          {query && <button type="button" aria-label="Clear" onClick={() => { setQuery(""); setSubmitted(""); setSuggestions([]); router.push("/search"); }}><X size={18} className="text-muted" /></button>}
        </form>
        {suggestions.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl bg-white shadow-raised">
            {suggestions.map((s) => (
              <li key={s}><button onClick={() => go(s)} className="flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm hover:bg-brand-soft"><SearchIcon size={14} className="text-ink-soft" />{s}</button></li>
            ))}
          </ul>
        )}
      </div>

      {showDiscovery ? (
        <div className="mt-6 space-y-6">
          {recent.length > 0 && (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-bold">Recent searches</h2>
                <button onClick={() => clearRecentSearches().then(() => setRecent([]))} className="text-xs font-bold text-danger">Clear all</button>
              </div>
              <div className="flex flex-wrap gap-2">{recent.map((r) => <button key={r.id} onClick={() => go(r.query)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm"><Clock size={13} className="text-ink-soft" />{r.query}</button>)}</div>
            </section>
          )}
          {trending.length > 0 && (
            <section>
              <h2 className="mb-2 font-bold">Trending now</h2>
              <div className="flex flex-wrap gap-2">{trending.map((t) => <button key={t.query} onClick={() => go(t.query)} className="min-h-10 rounded-full border border-brand-ring bg-brand-soft px-4 text-sm font-semibold text-brand-dark">{t.query}</button>)}</div>
            </section>
          )}
          {recent.length === 0 && trending.length === 0 && <p className="py-12 text-center text-sm text-ink-soft">Type something to start searching.</p>}
        </div>
      ) : (
        <div className="mt-4">
          <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
            <button className={pill(category === null)} onClick={() => { setCategory(null); run(submitted, { category: null }); }}>✨ All</button>
            {cats.map((c) => <button key={c.id} className={pill(category === c.id)} onClick={() => { setCategory(c.id); run(submitted, { category: c.id }); }}>{emojiFor(c.name)} {c.name}</button>)}
          </div>
          <div className="no-scrollbar -mx-4 mb-5 flex items-center gap-2 overflow-x-auto px-4">
            {SORTS.map((o) => <button key={o.key} className={pill(sort === o.key)} onClick={() => { setSort(o.key); run(submitted, { sort: o.key }); }}>{o.label}</button>)}
            <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => e.key === "Enter" && run(submitted, { maxPrice })} onBlur={() => run(submitted, { maxPrice })} inputMode="numeric" placeholder="Max ₹" className="h-10 w-24 shrink-0 rounded-full border border-line bg-white px-4 text-sm outline-none focus:border-brand" aria-label="Maximum price" />
          </div>

          {loading ? <ProductGridSkeleton n={8} /> : error ? (
            <p className="rounded-card bg-danger-soft p-4 text-center text-sm font-semibold text-danger">{error}</p>
          ) : products.length === 0 && merchants.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-skeleton text-muted"><SearchIcon size={44} /></div>
              <h2 className="text-lg font-bold">{submitted ? `No results for “${submitted}”` : "No results found"}</h2>
              <p className="mt-1 text-sm text-ink-soft">Check the spelling, try a more general word, or clear the filters.</p>
            </div>
          ) : (
            <div className="space-y-8">
              {merchants.length > 0 && (
                <section>
                  <h2 className="mb-3 text-lg font-bold">Stores</h2>
                  <div className="grid gap-3 sm:grid-cols-2">{merchants.map((m) => <MerchantCard key={m.id} m={m} layout="row" />)}</div>
                </section>
              )}
              {products.length > 0 && (
                <section>
                  <h2 className="mb-3 text-lg font-bold">Products ({products.length})</h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
