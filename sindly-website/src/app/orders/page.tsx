"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Receipt } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { errMsg, fetchOrders } from "@/lib/api";
import { STATUS_STYLE, dateTime, inr, statusLabel } from "@/lib/format";
import type { OrderSummary } from "@/lib/types";


function Orders() {
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => { setError(""); fetchOrders().then(setOrders).catch((e) => setError(errMsg(e, "Couldn't load your orders."))); }, []);
  useEffect(load, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!orders) return <div className="mx-auto max-w-3xl space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>;
  if (orders.length === 0)
    return <EmptyState icon={<Receipt size={44} />} title="No orders yet" text="When you place an order it will show up here."><Link href="/" className="inline-flex min-h-11 items-center rounded-2xl bg-brand px-6 font-bold text-white">Start shopping</Link></EmptyState>;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-extrabold">My orders</h1>
      <div className="space-y-3">
        {orders.map((o) => (
          <Link key={o.id} href={`/orders/${o.id}`} className="tap flex items-center gap-3 rounded-card bg-white p-4 shadow-card hover:shadow-raised">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2"><p className="truncate font-bold">{o.merchant_name_snapshot}</p><span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLE[o.status]}`}>{statusLabel(o.status)}</span></div>
              <p className="text-xs text-muted">{o.order_number} · {dateTime(o.created_at)}</p>
              <p className="mt-1 text-sm text-ink-soft">{o.total_quantity} item(s) · <b className="text-ink">{inr(o.total_amount)}</b> · {o.payment_method === "cod" ? "Cash on delivery" : o.payment_status === "paid" ? "Paid online" : "Online"}</p>
            </div>
            <ChevronRight size={20} className="text-muted" />
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function OrdersPage() {
  return <RequireAuth><Orders /></RequireAuth>;
}
