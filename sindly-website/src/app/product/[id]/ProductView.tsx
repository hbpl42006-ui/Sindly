"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronLeft, Star, Store, XCircle } from "lucide-react";
import { Avatar, ErrorState, Skeleton, Stepper, useToast } from "@/components/ui";
import { useAddToCart } from "@/components/useAddToCart";
import { errMsg, fetchProduct } from "@/lib/api";
import { inr } from "@/lib/format";
import type { ProductDetail, ProductVariant } from "@/lib/types";

export function ProductView({ id }: { id: number }) {
  const add = useAddToCart();
  const toast = useToast();
  const [p, setP] = useState<ProductDetail | null>(null);
  const [v, setV] = useState<ProductVariant | null>(null);
  const [qty, setQty] = useState(1);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setState("loading");
    fetchProduct(id)
      .then((d) => {
        setP(d);
        setV(d.variants.find((x) => x.is_active && x.in_stock) ?? d.variants.find((x) => x.is_active) ?? d.variants[0] ?? null);
        setState("ok");
      })
      .catch((e) => { setError(errMsg(e, "Couldn't load this product.")); setState("error"); });
  }, [id]);

  if (state === "loading")
    return (
      <div className="grid gap-6 md:grid-cols-2"><Skeleton className="h-80 !rounded-3xl md:h-[28rem]" /><div className="space-y-3"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-10 w-1/3" /><Skeleton className="h-24" /></div></div>
    );
  if (state === "error" || !p) return <ErrorState message={error || "Product not found."} />;

  const out = !v || !v.in_stock || !v.is_active;
  const max = Math.max(1, v?.quantity_available ?? 1);
  const total = v ? Number(v.price) * qty : 0;

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/" className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-ink-soft hover:text-brand"><ChevronLeft size={18} /> Back to shop</Link>
      <div className="grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="flex h-72 items-center justify-center rounded-3xl bg-brand-soft md:h-[28rem]">
          <Avatar name={p.name} url={p.image_url} className="h-44 w-44 rounded-3xl md:h-60 md:w-60" text="text-6xl" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-dark"><Store size={13} /> {p.merchant_name}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-bold"><Star size={12} className="fill-rating text-rating" /> 4.5</span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{p.name}</h1>
          {v && <p className="mt-1 text-3xl font-extrabold text-brand">{inr(v.price)}</p>}
          {p.description && <p className="mt-3 text-ink-soft">{p.description}</p>}

          <h2 className="mb-3 mt-6 font-bold">Choose an option</h2>
          <div className="flex flex-wrap gap-2">
            {p.variants.map((x) => {
              const disabled = !x.is_active || !x.in_stock;
              const on = v?.id === x.id;
              return (
                <button key={x.id} disabled={disabled} onClick={() => { setV(x); setQty(1); }}
                  className={`min-h-12 min-w-24 rounded-full border-2 px-5 py-1.5 text-center transition disabled:opacity-45 ${on ? "border-brand bg-brand text-white" : "border-line bg-white"}`}>
                  <span className="block text-sm font-bold">{x.name}</span>
                  <span className={`block text-xs ${on ? "text-white/90" : "text-ink-soft"}`}>{disabled ? "Out of stock" : inr(x.price)}</span>
                </button>
              );
            })}
          </div>
          {v && (
            <p className={`mt-4 inline-flex items-center gap-1.5 text-sm font-semibold ${out ? "text-danger" : "text-success"}`}>
              {out ? <XCircle size={16} /> : <CheckCircle2 size={16} />} {out ? "Out of stock" : `In stock · ${v.quantity_available} left`}
            </p>
          )}

          <div className="fixed inset-x-0 bottom-14 z-30 flex items-center gap-3 bg-white p-3 shadow-float md:static md:mt-8 md:bg-transparent md:p-0 md:shadow-none">
            <Stepper qty={qty} disabled={out} onDec={() => setQty((q) => Math.max(1, q - 1))} onInc={() => setQty((q) => Math.min(max, q + 1))} />
            <button
              disabled={out || adding || !v}
              onClick={async () => { if (!v) return; setAdding(true); await add(v.id, qty, p.name).catch(() => toast("Could not add", "err")); setAdding(false); }}
              className="tap flex min-h-13 flex-1 items-center justify-between rounded-card bg-brand px-5 font-bold text-white hover:bg-brand-dark disabled:bg-muted"
            >
              <span>{out ? "Out of stock" : adding ? "Adding..." : "Add to cart"}</span>
              {!out && !adding && <span>{inr(total)}</span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
