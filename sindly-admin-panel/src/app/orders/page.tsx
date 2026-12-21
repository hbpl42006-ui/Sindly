"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { fetchOrders } from "@/lib/api";
import { AdminOrderSummary } from "@/lib/types";

const STATUSES = ["", "placed", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"];

export default function OrdersPage() {
  const [orders, setOrders] = useState<AdminOrderSummary[]>([]);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setOrders(
        await fetchOrders({
          status: status || undefined,
          search: search.trim() || undefined,
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load orders");
    }
  }, [status, search]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AdminShell>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
          <p className="text-sm text-slate-500">Platform-wide order monitoring and moderation.</p>
        </div>
        <div className="flex gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            {STATUSES.map((s) => (
              <option key={s || "all"} value={s}>
                {s ? s.replace(/_/g, " ").toUpperCase() : "All Statuses"}
              </option>
            ))}
          </select>
          <input
            placeholder="Order ID or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white w-56"
          />
        </div>
      </div>

      {error && <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-left">
            <tr>
              <th className="px-5 py-3 font-medium">Order</th>
              <th className="px-5 py-3 font-medium">Merchant</th>
              <th className="px-5 py-3 font-medium">Customer</th>
              <th className="px-5 py-3 font-medium">Zone</th>
              <th className="px-5 py-3 font-medium">Total</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-medium">
                  <Link href={`/orders/${o.id}`} className="text-orange-600 hover:underline">
                    {o.order_number}
                  </Link>
                </td>
                <td className="px-5 py-3 text-slate-700">{o.merchant_name_snapshot}</td>
                <td className="px-5 py-3 text-slate-600">{o.customer_phone || "-"}</td>
                <td className="px-5 py-3 text-slate-600">{o.zone_name || "-"}</td>
                <td className="px-5 py-3 font-medium text-slate-900">₹{o.total_amount}</td>
                <td className="px-5 py-3">
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 uppercase">
                    {o.status.replace(/_/g, " ")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
