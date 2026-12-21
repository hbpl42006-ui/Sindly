"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { fetchMerchantDetail } from "@/lib/api";
import { AdminMerchantDetail } from "@/lib/types";

export default function MerchantDetailPage() {
  const params = useParams();
  const id = Number(params.id);
  const [merchant, setMerchant] = useState<AdminMerchantDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMerchantDetail(id)
      .then(setMerchant)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load merchant"));
  }, [id]);

  return (
    <AdminShell>
      <Link href="/merchants" className="text-sm text-orange-600 font-medium">← Back to Merchants</Link>
      {error && <div className="mt-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
      {!merchant ? (
        <div className="mt-4 text-sm text-slate-500">Loading merchant...</div>
      ) : (
        <div className="mt-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h1 className="text-2xl font-bold text-slate-900">{merchant.name}</h1>
            <p className="text-sm text-slate-500 mt-1">
              {merchant.zone_name || "No zone"} · Status: <span className="font-semibold uppercase">{merchant.status}</span> · Revenue: ₹{merchant.total_revenue}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="font-semibold text-slate-900 mb-3">Staff ({merchant.staff.length})</h2>
              {merchant.staff.length === 0 ? (
                <div className="text-sm text-slate-500">No staff linked.</div>
              ) : (
                <ul className="space-y-2 text-sm">
                  {merchant.staff.map((s) => (
                    <li key={s.id} className="flex justify-between">
                      <span>{s.name} ({s.email})</span>
                      <span className="text-xs font-semibold uppercase text-slate-500">{s.role}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="font-semibold text-slate-900 mb-3">Products ({merchant.products.length})</h2>
              <ul className="space-y-2 text-sm">
                {merchant.products.map((p) => (
                  <li key={p.id} className="flex justify-between">
                    <span>{p.name}</span>
                    <span className="text-xs text-slate-500">{p.variant_count} variant(s)</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 font-semibold text-slate-900">Recent Orders</div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {merchant.recent_orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-5 py-3">
                      <Link href={`/orders/${o.id}`} className="text-orange-600 font-medium hover:underline">
                        {o.order_number}
                      </Link>
                    </td>
                    <td className="px-5 py-3 uppercase text-xs font-semibold text-slate-600">{o.status}</td>
                    <td className="px-5 py-3 font-medium">₹{o.total_amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
