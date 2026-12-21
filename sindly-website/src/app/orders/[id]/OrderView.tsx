"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bike, Check, CheckCircle2, Home, MapPin, Navigation, Store, XCircle } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { ErrorState, Skeleton } from "@/components/ui";
import { errMsg, fetchOrder, fetchPaymentStatus } from "@/lib/api";
import { dateTime, inr, statusLabel } from "@/lib/format";
import { subscribeToOrder } from "@/lib/realtime";
import type { OrderDetail, OrderStatus } from "@/lib/types";

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: "placed", label: "Order placed" },
  { status: "confirmed", label: "Confirmed by store" },
  { status: "preparing", label: "Preparing your order" },
  { status: "ready", label: "Ready for pickup" },
  { status: "out_for_delivery", label: "Out for delivery" },
  { status: "delivered", label: "Delivered" },
];

function Tracker() {
  const id = Number(useParams<{ id: string }>().id);
  const placed = useSearchParams().get("placed") === "1";
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const load = useCallback(async () => {
    try { setOrder(await fetchOrder(id)); setError(""); } catch (e) { setError(errMsg(e, "Could not load this order.")); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  // real-time: wss://api.sindly.store/ws/orders/{id}/
  useEffect(() => {
    return subscribeToOrder(id, (msg) => {
      if (msg.type === "order_status_update") {
        const m = msg as { status: OrderStatus; payment_status: OrderDetail["payment_status"]; note: string; timestamp: string };
        setOrder((prev) => {
          if (!prev) return prev;
          const seen = prev.status_history.some((h) => h.status === m.status);
          return { ...prev, status: m.status, payment_status: m.payment_status,
            status_history: seen ? prev.status_history : [...prev.status_history, { id: Date.now(), status: m.status, note: m.note, changed_at: m.timestamp }] };
        });
      } else if (msg.type === "rider_location_update") {
        const m = msg as { lat: number; lng: number };
        setCoords({ lat: m.lat, lng: m.lng });
      }
    });
  }, [id]);

  // online order still awaiting the gateway result: reconcile with the backend until it is final
  const awaiting = order?.status === "payment_pending";
  useEffect(() => {
    if (!awaiting) return;
    const t = setInterval(async () => {
      try { if ((await fetchPaymentStatus(id)).is_final) { clearInterval(t); load(); } } catch { /* keep trying */ }
    }, 3000);
    return () => clearInterval(t);
  }, [awaiting, id, load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!order) return <div className="mx-auto max-w-3xl space-y-3"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;

  const cancelled = order.status === "cancelled";
  const cur = STEPS.findIndex((s) => s.status === order.status);
  const hist = new Map(order.status_history.map((h) => [h.status, h]));
  const card = "rounded-card bg-white p-5 shadow-card";
  const dot = (on: boolean) => `flex h-10 w-10 items-center justify-center rounded-full ${on ? "bg-brand text-white" : "bg-line text-muted"}`;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {placed && order.status !== "cancelled" && (
        <div className="flex items-center gap-3 rounded-card bg-success-soft p-4 text-success">
          <CheckCircle2 size={28} /><div><p className="font-extrabold">Order placed!</p><p className="text-sm">Thank you for ordering from {order.merchant_name_snapshot}.</p></div>
        </div>
      )}

      <section className="rounded-3xl bg-white p-5 shadow-raised">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs text-muted">{order.order_number}</p><h1 className="text-xl font-extrabold">{order.merchant_name_snapshot}</h1></div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${cancelled ? "bg-danger-soft text-danger" : order.status === "delivered" ? "bg-success-soft text-success" : "bg-brand-soft text-brand-dark"}`}>{statusLabel(order.status)}</span>
        </div>
        {/* Store -> Rider -> You */}
        <div className="mt-6 flex items-center">
          <div className="flex w-16 flex-col items-center gap-1"><span className={dot(cur >= 0 && !cancelled)}><Store size={18} /></span><span className="text-xs font-semibold text-ink-soft">Store</span></div>
          <div className={`mb-5 h-1 flex-1 rounded ${cur >= 2 ? "bg-brand" : "bg-line"}`} />
          <div className="flex w-16 flex-col items-center gap-1"><span className={dot(order.status === "out_for_delivery" || order.status === "delivered")}><Bike size={18} /></span><span className="text-xs font-semibold text-ink-soft">{order.status === "out_for_delivery" ? "On the way" : "Rider"}</span></div>
          <div className={`mb-5 h-1 flex-1 rounded ${order.status === "delivered" ? "bg-brand" : "bg-line"}`} />
          <div className="flex w-16 flex-col items-center gap-1"><span className={dot(order.status === "delivered")}><Home size={18} /></span><span className="text-xs font-semibold text-ink-soft">You</span></div>
        </div>
      </section>

      {coords && order.status === "out_for_delivery" && (
        <section className="flex items-center gap-3 rounded-card bg-white p-4 shadow-card">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand"><Navigation size={20} /></span>
          <div><p className="font-bold">Rider location (live)</p><p className="text-xs text-ink-soft">{coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}</p></div>
        </section>
      )}

      <section className={card}>
        <h2 className="mb-4 font-bold">Order tracking</h2>
        {awaiting ? (
          <p className="rounded-xl bg-warning-soft p-3 text-sm font-semibold text-warning">Waiting for your payment to be confirmed…</p>
        ) : cancelled ? (
          <p className="flex items-center gap-2 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger"><XCircle size={18} /> This order was cancelled.</p>
        ) : (
          <ol>
            {STEPS.map((s, i) => {
              const done = i < cur || order.status === "delivered";
              const current = i === cur && order.status !== "delivered";
              const h = hist.get(s.status);
              return (
                <li key={s.status} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="relative flex h-7 w-7 items-center justify-center">
                      {current && <span className="pulse-ring absolute h-7 w-7 rounded-full bg-brand" />}
                      <span className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors duration-500 ${done ? "border-success bg-success text-white" : current ? "border-brand bg-white" : "border-line bg-white"}`}>
                        {done ? <Check size={15} /> : current ? <span className="h-2.5 w-2.5 rounded-full bg-brand" /> : null}
                      </span>
                    </span>
                    {i < STEPS.length - 1 && <span className={`my-0.5 w-0.5 flex-1 transition-colors duration-500 ${i < cur || order.status === "delivered" ? "bg-success" : "bg-line"}`} style={{ minHeight: 24 }} />}
                  </div>
                  <div className="pb-4">
                    <p className={`text-sm font-bold ${done || current ? "" : "text-muted"}`}>{s.label}</p>
                    <p className="text-xs text-ink-soft">{h ? dateTime(h.changed_at) : "Pending"}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-2 font-bold">Delivery address</h2>
        <p className="flex items-center gap-1 text-sm font-bold"><MapPin size={15} className="text-brand" /> {order.address_label_snapshot.toUpperCase()}</p>
        <p className="text-sm text-ink-soft">{order.address_line_snapshot}</p>
        {order.landmark_snapshot && <p className="text-xs text-ink-soft">Near {order.landmark_snapshot}</p>}
        <p className="text-xs text-ink-soft">{order.city_snapshot} - {order.pincode_snapshot}{order.zone_name_snapshot ? ` · ${order.zone_name_snapshot}` : ""}</p>
        {order.notes && <p className="mt-1 text-xs font-semibold text-brand-dark">Note: {order.notes}</p>}
      </section>

      <section className={card}>
        <h2 className="mb-3 font-bold">Order items</h2>
        {order.items.map((it) => (
          <div key={it.id} className="mb-2 flex items-center gap-3 text-sm">
            <span className="rounded-lg bg-brand-soft px-2 py-1 text-xs font-extrabold text-brand-dark">{it.quantity}×</span>
            <span className="min-w-0 flex-1"><span className="block font-semibold">{it.product_name_snapshot}</span><span className="text-xs text-ink-soft">{it.variant_name_snapshot} · {inr(it.unit_price_snapshot)}</span></span>
            <span className="font-bold">{inr(it.line_total)}</span>
          </div>
        ))}
        <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><span className="text-ink-soft">Subtotal</span><span className="font-semibold">{inr(order.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-ink-soft">Delivery fee</span><span className="font-semibold text-success">{Number(order.delivery_fee) === 0 ? "FREE" : inr(order.delivery_fee)}</span></div>
          {Number(order.discount_amount) > 0 && <div className="flex justify-between text-success"><span>Coupon {order.coupon_code}</span><span className="font-semibold">-{inr(order.discount_amount!)}</span></div>}
          <div className="flex justify-between"><span className="text-ink-soft">Payment ({order.payment_method === "cod" ? "Cash on delivery" : "Online"})</span><span className="font-semibold capitalize">{order.payment_status}</span></div>
          <div className="flex justify-between border-t border-line pt-2 text-lg font-extrabold"><span>Total</span><span className="text-brand">{inr(order.total_amount)}</span></div>
        </div>
      </section>
      <div className="flex gap-3"><Link href="/orders" className="flex min-h-12 flex-1 items-center justify-center rounded-2xl border-2 border-line font-bold">All orders</Link><Link href="/" className="flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-brand font-bold text-white">Continue shopping</Link></div>
    </div>
  );
}

export function OrderView() {
  return <RequireAuth><Tracker /></RequireAuth>;
}
