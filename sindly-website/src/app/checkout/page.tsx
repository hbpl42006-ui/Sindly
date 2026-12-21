"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Banknote, Building2, ChevronDown, ChevronUp, CreditCard, Home, MapPin } from "lucide-react";
import { AddressForm } from "@/components/AddressForm";
import { CouponBox, useCoupon } from "@/components/Coupon";
import { RequireAuth } from "@/components/RequireAuth";
import { EmptyState, Skeleton, Spinner } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import { errMsg, fetchAddresses, fetchPaymentStatus, placeOrder } from "@/lib/api";
import { openCashfreeCheckout } from "@/lib/cashfree";
import { inr } from "@/lib/format";
import type { CustomerAddress } from "@/lib/types";

const addrIcon = (l: string) => (l === "work" ? <Building2 size={18} /> : l === "home" ? <Home size={18} /> : <MapPin size={18} />);

function Checkout() {
  const router = useRouter();
  const { cart, loading: cartLoading, refresh } = useCart();
  const coupon = useCoupon(cart);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addrLoading, setAddrLoading] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);
  const [addingAddr, setAddingAddr] = useState(false);
  const [method, setMethod] = useState<"cod" | "online">("cod");
  const [notes, setNotes] = useState("");
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [failed, setFailed] = useState("");
  const [error, setError] = useState("");
  const submitLock = useRef(false);

  const loadAddresses = useCallback(async () => {
    try {
      const list = await fetchAddresses();
      setAddresses(list);
      setSelected((prev) => (prev && list.some((a) => a.id === prev) ? prev : (list.find((a) => a.is_default) ?? list[0])?.id ?? null));
    } finally {
      setAddrLoading(false);
    }
  }, []);
  useEffect(() => { loadAddresses(); }, [loadAddresses]);

  const pollUntilFinal = async (orderId: number) => {
    setVerifying(true);
    for (let i = 0; i < 30; i++) {
      try {
        const s = await fetchPaymentStatus(orderId);
        if (s.is_final) {
          await refresh();
          if (s.payment_status === "paid") return router.replace(`/orders/${orderId}?placed=1`);
          setFailed("Payment was not completed. Your cart is saved — you can try again.");
          setVerifying(false);
          return;
        }
      } catch { /* transient: keep polling */ }
      await new Promise((r) => setTimeout(r, 2000));
    }
    setFailed("We couldn't confirm your payment yet. If money was deducted, the order will show up under My Orders shortly.");
    setVerifying(false);
  };

  const place = async () => {
    if (submitLock.current) return;
    setError(""); setFailed("");
    if (!selected) return setError("Please select or add a delivery address.");
    submitLock.current = true;
    setSubmitting(true);
    try {
      const order = await placeOrder({
        address_id: selected,
        payment_method: method === "online" ? "cashfree" : "cod",
        notes: notes.trim() || undefined,
        coupon_code: coupon.coupon?.code,
      });
      if (order.online_payment) {
        // Cashfree hosted checkout in a modal; the backend (webhook / payment-status) decides the outcome.
        try {
          await openCashfreeCheckout(order.online_payment.payment_session_id, order.online_payment.environment);
        } catch (e) {
          setError(errMsg(e, "Could not open the payment window."));
        }
        await pollUntilFinal(order.id);
      } else {
        await refresh();
        router.replace(`/orders/${order.id}?placed=1`);
      }
    } catch (e) {
      setError(errMsg(e, "Could not place your order. Please try again."));
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  if (cartLoading || addrLoading) return <div className="mx-auto max-w-3xl space-y-3"><Skeleton className="h-28" /><Skeleton className="h-32" /><Skeleton className="h-40" /></div>;
  if (verifying)
    return <div className="flex flex-col items-center gap-4 py-24 text-center"><Spinner className="h-10 w-10 text-brand" /><p className="font-semibold">Confirming your payment…</p><p className="text-sm text-ink-soft">Please don&apos;t close this page.</p></div>;
  if (failed)
    return (
      <EmptyState icon={<CreditCard size={44} />} title="Payment not completed" text={failed}>
        <div className="flex flex-col gap-2"><button onClick={() => setFailed("")} className="min-h-12 rounded-2xl bg-brand px-8 font-bold text-white">Try again</button><Link href="/orders" className="text-sm font-semibold text-brand">View my orders</Link></div>
      </EmptyState>
    );
  if (!cart || cart.items.length === 0)
    return <EmptyState title="Your cart is empty" text="Add items before checking out."><Link href="/" className="inline-flex min-h-11 items-center rounded-2xl bg-brand px-6 font-bold text-white">Start shopping</Link></EmptyState>;

  const payable = Number(cart.subtotal) - coupon.discount;
  const selectedAddr = addresses.find((a) => a.id === selected);
  const card = "rounded-card bg-white p-4 shadow-card";
  const opt = (on: boolean) => `tap flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left ${on ? "border-brand bg-brand-soft" : "border-line"}`;

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold">Checkout</h1>

        <section className={card}>
          <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Delivery address</h2><Link href="/account/addresses" className="text-sm font-bold text-brand">Manage</Link></div>
          {addingAddr ? (
            <AddressForm onCancel={() => setAddingAddr(false)} onSaved={async (a) => { await loadAddresses(); setSelected(a.id); setAddingAddr(false); }} />
          ) : addresses.length === 0 ? (
            <button onClick={() => setAddingAddr(true)} className="min-h-12 w-full rounded-2xl border-2 border-dashed border-brand bg-brand-soft font-bold text-brand">+ Add a delivery address</button>
          ) : (
            <div className="space-y-2">
              {addresses.map((a) => (
                <button key={a.id} onClick={() => setSelected(a.id)} className={opt(a.id === selected)}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">{addrIcon(a.label)}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{a.label.toUpperCase()}{a.is_default ? " · Default" : ""}</span><span className="block truncate text-xs text-ink-soft">{a.address_line}, {a.city} - {a.pincode}</span></span>
                  <Radio on={a.id === selected} />
                </button>
              ))}
              <button onClick={() => setAddingAddr(true)} className="min-h-10 text-sm font-bold text-brand">+ Add new address</button>
            </div>
          )}
        </section>

        <section className={card}>
          <h2 className="mb-3 font-bold">Payment method</h2>
          <div className="space-y-2">
            <button onClick={() => setMethod("cod")} className={opt(method === "cod")}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-success-soft text-success"><Banknote size={22} /></span>
              <span className="flex-1"><span className="block font-bold">Cash on Delivery</span><span className="block text-xs text-ink-soft">Pay when your order arrives</span></span><Radio on={method === "cod"} />
            </button>
            <button onClick={() => setMethod("online")} className={opt(method === "online")}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand"><CreditCard size={22} /></span>
              <span className="flex-1"><span className="block font-bold">Pay Online</span><span className="block text-xs text-ink-soft">UPI, cards, netbanking, wallets — secured by Cashfree</span></span><Radio on={method === "online"} />
            </button>
          </div>
        </section>

        <section className={card}>
          <h2 className="mb-3 font-bold">Have a coupon?</h2>
          <CouponBox c={coupon} />
        </section>

        <section className={card}>
          <h2 className="mb-2 font-bold">Delivery notes (optional)</h2>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={300} placeholder="e.g. Ring the bell twice" className="w-full rounded-xl border-2 border-line bg-canvas p-3 text-sm outline-none focus:border-brand" />
        </section>
      </div>

      <aside className="h-fit space-y-4 lg:sticky lg:top-28">
        <section className={card}>
          <button onClick={() => setSummaryOpen((o) => !o)} className="flex w-full items-center justify-between font-bold">Order summary {summaryOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>
          <p className="mt-1 text-xs font-semibold text-brand-dark">{cart.merchant_name}</p>
          {summaryOpen && cart.items.map((it) => (
            <div key={it.id} className="mt-2 flex justify-between gap-2 text-sm"><span className="truncate text-ink-soft">{it.quantity} × {it.product_name} ({it.variant_name})</span><span className="font-semibold">{inr(it.line_total)}</span></div>
          ))}
          <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
            <div className="flex justify-between"><span className="text-ink-soft">Delivery fee</span><span className="font-semibold text-success">FREE</span></div>
            {coupon.coupon && <div className="flex justify-between text-success"><span>Coupon ({coupon.coupon.code})</span><span className="font-semibold">-{inr(coupon.discount)}</span></div>}
            <div className="flex justify-between text-lg font-extrabold"><span>Total</span><span>{inr(payable)}</span></div>
          </div>
        </section>
        {error && <p className="rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">{error}</p>}
        {selectedAddr && <p className="px-1 text-xs text-ink-soft">Delivering to <b>{selectedAddr.label}</b> — {selectedAddr.address_line}</p>}
        <button onClick={place} disabled={submitting || !selected} className="tap flex min-h-14 w-full items-center justify-between rounded-card bg-brand px-5 font-bold text-white hover:bg-brand-dark disabled:opacity-60">
          {submitting ? <span className="mx-auto"><Spinner /></span> : <><span>{method === "online" ? "Pay & place order" : "Place order"}</span><span>{inr(payable)}</span></>}
        </button>
        {method === "online" && <p className="text-center text-xs text-muted">You&apos;ll complete the payment in a secure Cashfree window.</p>}
      </aside>
    </div>
  );
}

function Radio({ on }: { on: boolean }) {
  return <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-brand" : "border-muted"}`}>{on && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}</span>;
}

export default function CheckoutPage() {
  return <RequireAuth><Checkout /></RequireAuth>;
}
