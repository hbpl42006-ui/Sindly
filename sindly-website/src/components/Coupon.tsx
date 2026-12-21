"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Tag } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { errMsg, validateCoupon } from "@/lib/api";
import { inr } from "@/lib/format";
import type { Cart, CouponValidation } from "@/lib/types";
import { Spinner } from "./ui";

const KEY = "sindly.coupon";

/** Coupon state shared by cart and checkout via sessionStorage (code only; always re-validated server-side). */
export function useCoupon(cart: Cart | null) {
  const [coupon, setCoupon] = useState<CouponValidation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const { user } = useAuth();
  const subtotal = cart?.subtotal;
  const merchantId = cart?.merchant_id ?? null;

  const apply = useCallback(async (code: string, silent = false) => {
    if (!subtotal) return;
    setApplying(true);
    setError(null);
    try {
      const v = await validateCoupon(code.trim().toUpperCase(), subtotal, merchantId);
      setCoupon(v);
      sessionStorage.setItem(KEY, v.code);
    } catch (e) {
      setCoupon(null);
      sessionStorage.removeItem(KEY);
      if (!silent) setError(errMsg(e, "Invalid coupon code."));
    } finally {
      setApplying(false);
    }
  }, [subtotal, merchantId]);

  const remove = useCallback(() => {
    setCoupon(null);
    setError(null);
    sessionStorage.removeItem(KEY);
  }, []);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? sessionStorage.getItem(KEY) : null;
    if (saved && user && subtotal) apply(saved, true);
    // re-validate when the cart total changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal, merchantId, user?.id]);

  const discount = coupon ? Number(coupon.discount_amount) : 0;
  return { coupon, discount, error, applying, apply, remove };
}

export function CouponBox({ c }: { c: ReturnType<typeof useCoupon> }) {
  const { user } = useAuth();
  const [input, setInput] = useState("");
  if (!user)
    return <p className="rounded-xl bg-brand-soft p-3 text-sm"><Link href="/login?next=/cart" className="font-bold text-brand">Login</Link> to apply a coupon.</p>;
  if (c.coupon)
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl bg-success-soft p-3 text-sm font-semibold text-success">
        <span className="inline-flex items-center gap-1.5"><Tag size={15} /> {c.coupon.code} applied — you save {inr(c.coupon.discount_amount)}</span>
        <button onClick={c.remove} className="text-xs font-bold text-brand">Remove</button>
      </div>
    );
  return (
    <div>
      <div className="flex h-12 overflow-hidden rounded-xl border-2 border-line bg-canvas focus-within:border-brand">
        <span className="flex items-center pl-3 text-muted"><Tag size={16} /></span>
        <input value={input} onChange={(e) => setInput(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === "Enter" && input.trim() && c.apply(input)} placeholder="Enter coupon code" className="min-w-0 flex-1 bg-transparent px-3 text-sm font-semibold outline-none" aria-label="Coupon code" />
        <button disabled={!input.trim() || c.applying} onClick={() => c.apply(input)} className="flex min-w-20 items-center justify-center bg-brand px-4 text-sm font-bold text-white disabled:opacity-60">
          {c.applying ? <Spinner className="h-4 w-4" /> : "Apply"}
        </button>
      </div>
      {c.error && <p className="mt-1.5 text-xs font-semibold text-danger">{c.error}</p>}
    </div>
  );
}
