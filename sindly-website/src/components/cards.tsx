"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Star, Zap, MapPin, Check } from "lucide-react";
import { fetchProduct } from "@/lib/api";
import { inr } from "@/lib/format";
import type { Merchant, ProductListItem } from "@/lib/types";
import { Avatar, Spinner } from "./ui";
import { useAddToCart } from "./useAddToCart";

export function ProductCard({ p }: { p: ProductListItem }) {
  const router = useRouter();
  const add = useAddToCart();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const quickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    try {
      const detail = await fetchProduct(p.id);
      const buyable = detail.variants.filter((v) => v.is_active && v.in_stock);
      if (buyable.length === 1) {
        if (await add(buyable[0].id, 1, p.name)) {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      } else {
        router.push(`/product/${p.id}`); // several options (or none in stock): choose on the product page
      }
    } catch {
      router.push(`/product/${p.id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Link href={`/product/${p.id}`} className="tap group relative block rounded-card bg-white shadow-card transition hover:shadow-raised">
      <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-t-card bg-brand-soft sm:h-44">
        <Avatar name={p.name} url={p.image_url} className="h-24 w-24 rounded-xl sm:h-28 sm:w-28" />
        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-semibold">
          <Star size={11} className="fill-rating text-rating" /> 4.5
        </span>
      </div>
      <button
        aria-label={`Add ${p.name} to cart`}
        onClick={quickAdd}
        disabled={busy}
        className="absolute right-3 top-[7.75rem] flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-white bg-brand text-white shadow-raised transition hover:bg-brand-dark sm:top-[9.75rem]"
      >
        {busy ? <Spinner className="h-4 w-4" /> : done ? <Check size={20} /> : <Plus size={22} />}
      </button>
      <div className="p-3">
        <h3 className="truncate pr-8 text-sm font-semibold">{p.name}</h3>
        <p className="truncate text-xs text-muted">{p.merchant_name}</p>
        <p className="mt-2 text-base font-extrabold">{p.starting_price ? inr(p.starting_price) : "View options"}</p>
      </div>
    </Link>
  );
}

export function MerchantCard({ m, onClick, layout = "carousel" }: { m: Merchant; onClick?: () => void; layout?: "carousel" | "row" }) {
  const rating = (
    <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-bold text-success">
      <Star size={11} className="fill-rating text-rating" /> 4.6
    </span>
  );
  if (layout === "row") {
    return (
      <button onClick={onClick} className="tap flex w-full items-center gap-3 rounded-card bg-white p-3 text-left shadow-card">
        <Avatar name={m.name} url={m.image_url} className="h-14 w-14 rounded-xl" text="text-lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate font-bold">{m.name}</h3>
            {rating}
          </div>
          <p className="truncate text-xs text-ink-soft">{m.description || "Local essentials delivered fast"}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin size={12} /> {m.zone_name || "Nearby"} · <Zap size={12} className="text-brand" /> 20–30 min</p>
        </div>
      </button>
    );
  }
  return (
    <button onClick={onClick} className="tap w-64 shrink-0 overflow-hidden rounded-3xl bg-white text-left shadow-raised sm:w-72">
      <div className="relative h-24 bg-brand-soft">
        <div className="absolute left-3 top-3 rounded-2xl bg-white p-1 shadow-card">
          <Avatar name={m.name} url={m.image_url} className="h-12 w-12 rounded-xl" text="text-base" />
        </div>
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold shadow-card">
          <Zap size={12} className="text-brand" /> 20–30 min
        </span>
      </div>
      <div className="p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate font-bold">{m.name}</h3>
          {rating}
        </div>
        <p className="mt-0.5 truncate text-xs text-ink-soft">{m.description || "Local essentials delivered fast"}</p>
        <p className="mt-1.5 flex items-center gap-1 text-xs text-muted"><MapPin size={12} /> {m.zone_name || "Nearby"}</p>
      </div>
    </button>
  );
}

const TINTS = ["#FFF0E6", "#E8F6EE", "#FFF5D6", "#EAF1FF", "#FCEBF3", "#F1ECFF"];
export function emojiFor(label: string) {
  const l = label.toLowerCase();
  if (l === "all") return "✨";
  if (l.includes("grocery") || l.includes("staple")) return "🛒";
  if (l.includes("fruit") || l.includes("veg")) return "🥬";
  if (l.includes("dairy") || l.includes("egg") || l.includes("milk")) return "🥛";
  if (l.includes("snack") || l.includes("chip")) return "🍿";
  if (l.includes("drink") || l.includes("bev")) return "🥤";
  return "🛍️";
}
export function CategoryCircle({ label, active, index, onClick }: { label: string; active: boolean; index: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="tap flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5 sm:w-20">
      <span
        className={`flex h-16 w-16 items-center justify-center rounded-full border-2 text-3xl transition sm:h-[4.5rem] sm:w-[4.5rem] ${active ? "border-brand" : "border-transparent"}`}
        style={{ background: TINTS[index % TINTS.length] }}
      >
        {emojiFor(label)}
      </span>
      <span className={`w-full truncate text-center text-xs font-semibold ${active ? "text-brand" : "text-ink-soft"}`}>{label}</span>
    </button>
  );
}

export function ProductGridSkeleton({ n = 8 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="skeleton h-60 !rounded-card sm:h-72" />
      ))}
    </div>
  );
}
