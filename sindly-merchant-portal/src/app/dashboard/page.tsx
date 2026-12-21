"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import { PortalShell } from "@/components/PortalShell";
import { fetchDashboard } from "@/lib/api";
import { MerchantDashboard } from "@/lib/types";

export default function DashboardPage() {
  const [data, setData] = useState<MerchantDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboard()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, []);

  return (
    <PortalShell>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            {data ? data.merchant_name : "Store overview"}
          </p>
        </div>
        <Link
          href="/orders"
          className="px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700"
        >
          Manage Orders
        </Link>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {!data ? (
        <div className="text-slate-500 text-sm">Loading dashboard...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard label="Today's Orders" value={String(data.today_orders_count)} />
            <StatCard label="Pending Orders" value={String(data.pending_orders_count)} accent />
            <StatCard label="Total Revenue" value={`₹${data.total_revenue}`} />
            <StatCard label="Products" value={String(data.product_count)} />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Recent Orders</h2>
              <Link href="/orders" className="text-sm text-orange-600 font-medium">
                View all →
              </Link>
            </div>
            {data.recent_orders.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">No orders yet.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-600 text-left">
                  <tr>
                    <th className="px-5 py-3 font-medium">Order</th>
                    <th className="px-5 py-3 font-medium">Items</th>
                    <th className="px-5 py-3 font-medium">Total</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_orders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {order.order_number}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {order.total_quantity}
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-900">
                        ₹{order.total_amount}
                      </td>
                      <td className="px-5 py-3">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 uppercase">
                          {order.status.replace(/_/g, " ")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </PortalShell>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
        {label}
      </div>
      <div
        className={`text-2xl font-bold mt-2 ${
          accent ? "text-orange-600" : "text-slate-900"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
