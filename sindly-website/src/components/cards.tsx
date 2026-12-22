"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Zap, MapPin, Check } from "lucide-react";
import { fetchProduct } from "@/lib/api";
import { inr } from "@/lib/format";
import type { Merchant, ProductListItem } from "@/lib/types";
import { KindArt, storeKind } from "./art";
import { Avatar, Spinner } from "./ui";
import { useAddToCart } from "./useAddToCart";

export function ProductCard({ p, category }: { p: ProductListItem; category?: string }) {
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
    <Link href={`/product/${p.id}`} className="lift group relative block overflow-hidden rounded-[1.375rem] border border-black/[0.04] bg-white shadow-card">
      <div className="relative h-40 overflow-hidden sm:h-48">
        <Avatar name={p.name} url={p.image_url} hint={category} className="h-full w-full transition-transform duration-300 group-hover:scale-105" />
        {category && (
          <span className="absolute left-2.5 top-2.5 max-w-[75%] truncate rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-ink-soft backdrop-blur">
            {category}
          </span>
        )}
      </div>
      <button
        aria-label={`Add ${p.name} to cart`}
        onClick={quickAdd}
        disabled={busy}
        className={`press absolute right-3 top-[8.5rem] flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-white text-white shadow-raised hover:bg-brand-dark sm:top-[10.5rem] ${done ? "bg-success" : "bg-brand"}`}
      >
        {busy ? <Spinner className="h-4 w-4" /> : done ? <Check size={20} /> : <Plus size={22} />}
      </button>
      <div className="p-4 pt-3.5">
        <h3 className="truncate pr-10 text-[15px] font-semibold leading-snug">{p.name}</h3>
        <p className="mt-0.5 truncate text-xs text-muted">{p.merchant_name}</p>
        <p className="mt-3 text-lg font-black tracking-tight">{p.starting_price ? inr(p.starting_price) : <span className="text-sm font-bold text-brand">View options</span>}</p>
      </div>
    </Link>
  );
}

export function MerchantCard({ m, onClick, layout = "carousel" }: { m: Merchant; onClick?: () => void; layout?: "carousel" | "row" }) {
  const kind = storeKind(m.name, m.description);
  const eta = (
    <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-white">
      <Zap size={12} className="fill-brand text-brand" /> 20–30 min
    </span>
  );
  const where = (
    <p className="mt-2 flex items-center gap-1 text-xs text-muted"><MapPin size={12} /> {m.zone_name || "Nearby"}</p>
  );
  if (layout === "row") {
    return (
      <button onClick={onClick} className="lift flex w-full items-center gap-3 rounded-card border border-black/[0.04] bg-white p-3 text-left shadow-card">
        <Avatar name={m.name} url={m.image_url} hint={`${m.name} ${m.description}`} className="h-14 w-14 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate font-bold">{m.name}</h3>
            {eta}
          </div>
          <p className="truncate text-xs text-ink-soft">{m.description || "Local essentials delivered fast"}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin size={12} /> {m.zone_name || "Nearby"}</p>
        </div>
      </button>
    );
  }
  return (
    <button onClick={onClick} className="lift w-64 shrink-0 overflow-hidden rounded-3xl border border-black/[0.04] bg-white text-left shadow-card sm:w-72">
      <div className="relative h-28 overflow-hidden">
        {m.image_url ? (
          <Avatar name={m.name} url={m.image_url} className="h-full w-full" />
        ) : (
          <KindArt kind={kind} className="h-full w-full" iconClass="h-16 w-16 opacity-90" />
        )}
        <span className="absolute right-3 top-3">{eta}</span>
      </div>
      <div className="p-4">
        <h3 className="truncate text-base font-bold">{m.name}</h3>
        <p className="mt-0.5 truncate text-xs text-ink-soft">{m.description || "Local essentials delivered fast"}</p>
        {where}
      </div>
    </button>
  );
}

const TINTS = ["#FFF0E6", "#E8F6EE", "#FFF5D6", "#EAF1FF", "#FCEBF3", "#F1ECFF"];
export function emojiFor(label: string) {
  const l = label.toLowerCase();
  const map: [string[], string][] = [
    [["all"], "✨"],
    [["fruit", "veg"], "🥬"],
    [["dairy", "egg", "milk"], "🥛"],
    [["biryani", "rice"], "🍛"],
    [["samosa", "chaat"], "🥟"],
    [["sweet", "mithai", "dessert", "ice cream"], "🍮"],
    [["bakery", "cake"], "🎂"],
    [["pizza", "burger"], "🍔"],
    [["fast food", "roll", "wrap"], "🌯"],
    [["chinese"], "🥡"],
    [["north indian", "south indian", "breakfast"], "🍽️"],
    [["tea", "coffee"], "☕"],
    [["snack", "chip"], "🍿"],
    [["drink", "bev"], "🥤"],
    [["dry fruit", "nut"], "🥜"],
    [["spice", "masala"], "🌶️"],
    [["oil", "ghee"], "🫒"],
    [["meat", "fish"], "🍗"],
    [["frozen"], "🧊"],
    [["personal", "beauty"], "🧴"],
    [["household", "clean"], "🧽"],
    [["baby"], "🍼"],
    [["pharmacy", "wellness", "medic"], "💊"],
    [["pet"], "🐾"],
    [["stationery"], "✏️"],
    [["grocery", "staple"], "🛒"],
  ];
  return map.find(([ks]) => ks.some((k) => l.includes(k)))?.[1] ?? "🛍️";
}
export function CategoryCircle({ label, active, index, onClick }: { label: string; active: boolean; index: number; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={active} className="press group flex w-[5.25rem] shrink-0 flex-col items-center gap-2 sm:w-24">
      <span
        className={`flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full text-[2rem] shadow-card transition duration-200 group-hover:scale-110 group-hover:shadow-raised sm:h-20 sm:w-20 ${active ? "scale-105 ring-[3px] ring-brand ring-offset-2 ring-offset-canvas" : "ring-1 ring-black/5"}`}
        style={{ background: active ? "#FFE3D1" : TINTS[index % TINTS.length] }}
      >
        {emojiFor(label)}
      </span>
      <span className={`w-full truncate text-center text-xs font-semibold transition-colors ${active ? "text-brand-dark" : "text-ink-soft"}`}>{label}</span>
      <span className={`h-1 rounded-full bg-brand transition-all duration-200 ${active ? "w-5" : "w-0"}`} />
    </button>
  );
}

export function ProductGridSkeleton({ n = 8 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="skeleton h-64 !rounded-[1.375rem] sm:h-80" />
      ))}
    </div>
  );
}
