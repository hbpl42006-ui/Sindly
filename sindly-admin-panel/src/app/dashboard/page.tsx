"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { fetchDashboard } from "@/lib/api";
import { AdminDashboard } from "@/lib/types";

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboard()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, []);

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Platform Dashboard</h1>
        <p className="text-sm text-slate-500">Live marketplace overview across all stores and riders.</p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}

      {!data ? (
        <div className="text-sm text-slate-500">Loading dashboard...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            <KPI label="Orders Today" value={String(data.total_orders_today)} />
            <KPI label="Revenue Today" value={`₹${data.total_revenue_today}`} accent />
            <KPI label="Pending Orders" value={String(data.pending_orders_count)} accent />
            <KPI label="Active Merchants" value={String(data.total_active_merchants)} />
            <KPI label="Active Riders (Online)" value={String(data.total_active_riders)} />
            <KPI label="Registered Customers" value={String(data.total_registered_customers)} />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Top Merchants (Last 7 Days)</h2>
              <Link href="/merchants" className="text-sm text-orange-600 font-medium">All merchants →</Link>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-left">
                <tr>
                  <th className="px-5 py-3 font-medium">Merchant</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Orders (7d)</th>
                  <th className="px-5 py-3 font-medium">Revenue (7d)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.top_merchants.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">
                      <Link href={`/merchants/${m.id}`} className="hover:text-orange-600">
                        {m.name}
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold uppercase ${m.status === "active" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                        {m.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{m.orders_7d}</td>
                    <td className="px-5 py-3 font-semibold text-slate-900">₹{m.revenue_7d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AdminShell>
  );
}

function KPI({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</div>
      <div className={`text-2xl font-bold mt-2 ${accent ? "text-orange-600" : "text-slate-900"}`}>{value}</div>
    </div>
  );
}
