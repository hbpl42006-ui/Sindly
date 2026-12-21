"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ShoppingBag, Store, Trash2 } from "lucide-react";
import { Avatar, EmptyState, ErrorState, Skeleton, Stepper, useToast } from "@/components/ui";
import { CouponBox, useCoupon } from "@/components/Coupon";
import { useCart } from "@/context/CartContext";
import { errMsg } from "@/lib/api";
import { inr } from "@/lib/format";
import type { CartItem } from "@/lib/types";

export default function CartPage() {
  const { cart, loading, updateItem, removeItem, clear, refresh } = useCart();
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const c = useCoupon(cart);

  if (loading) return <div className="mx-auto max-w-3xl space-y-3"><Skeleton className="h-16" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>;
  if (!cart) return <ErrorState message="Couldn't load your cart." onRetry={refresh} />;
  if (cart.items.length === 0)
    return (
      <EmptyState icon={<ShoppingBag size={44} />} title="Your cart is empty" text="Add something tasty from a store near you.">
        <Link href="/" className="inline-flex min-h-11 items-center rounded-2xl bg-brand px-6 font-bold text-white hover:bg-brand-dark">Start shopping</Link>
      </EmptyState>
    );

  const change = async (it: CartItem, q: number) => {
    setBusy(it.id);
    try { q < 1 ? await removeItem(it.id) : await updateItem(it.id, q); } catch (e) { toast(errMsg(e, "Could not update the cart."), "err"); }
    setBusy(null);
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_22rem]">
      <section className="overflow-hidden rounded-card bg-white shadow-card">
        <div className="flex items-center gap-3 border-b border-line p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand"><Store size={18} /></span>
          <div className="min-w-0 flex-1"><p className="text-xs text-muted">Ordering from</p><p className="truncate font-bold">{cart.merchant_name}</p></div>
          <button onClick={() => window.confirm("Remove all items from your cart?") && clear().catch((e) => toast(errMsg(e), "err"))} className="min-h-9 rounded-full bg-danger-soft px-3 text-xs font-bold text-danger">Clear</button>
        </div>
        {cart.items.map((it) => (
          <div key={it.id} className="flex gap-3 border-b border-line p-4 last:border-0">
            <Avatar name={it.product_name} url={it.product_image_url} className="h-16 w-16 shrink-0 rounded-xl" text="text-xl" />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2"><p className="font-semibold">{it.product_name}</p><p className="font-bold">{inr(it.line_total)}</p></div>
              <p className="text-xs text-ink-soft">{it.variant_name} · {inr(it.unit_price)} each</p>
              {!it.is_available && <p className="text-xs font-bold text-danger">No longer available</p>}
              {it.price_changed && <p className="text-xs font-bold text-warning">Price updated</p>}
              <div className="mt-2 flex items-center justify-between">
                <button onClick={() => change(it, 0)} disabled={busy === it.id} className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-danger"><Trash2 size={14} /> Remove</button>
                <Stepper qty={it.quantity} disabled={busy === it.id} onDec={() => change(it, it.quantity - 1)} onInc={() => change(it, it.quantity + 1)} />
              </div>
            </div>
          </div>
        ))}
      </section>

      <aside className="h-fit rounded-card bg-white p-5 shadow-raised lg:sticky lg:top-28">
        <h2 className="mb-3 font-bold">Bill details</h2>
        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-ink-soft">Subtotal ({cart.total_quantity} items)</span><span className="font-semibold">{inr(cart.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-ink-soft">Delivery fee</span><span className="font-semibold text-success">FREE</span></div>
          {c.coupon && <div className="flex justify-between"><span className="text-success">Coupon ({c.coupon.code})</span><span className="font-semibold text-success">-{inr(c.discount)}</span></div>}
          <div className="py-2"><CouponBox c={c} /></div>
          <div className="flex justify-between border-t border-line pt-3 text-lg font-extrabold"><span>Total</span><span>{inr(Number(cart.subtotal) - c.discount)}</span></div>
        </div>
        <Link href="/checkout" className="tap mt-4 flex min-h-13 items-center justify-between rounded-card bg-brand px-5 font-bold text-white hover:bg-brand-dark">
          <span>Proceed to checkout</span><span className="flex items-center gap-2">{inr(Number(cart.subtotal) - c.discount)} <ArrowRight size={18} /></span>
        </Link>
      </aside>
    </div>
  );
}
