"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { cancelOrder, fetchOrderDetail } from "@/lib/api";
import { AdminOrderDetail } from "@/lib/types";

export default function OrderDetailPage() {
  const params = useParams();
  const id = Number(params.id);
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      setOrder(await fetchOrderDetail(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load order");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async () => {
    if (!reason.trim()) {
      setError("Please enter a cancellation reason.");
      return;
    }
    if (!confirm("Force cancel this order? This action is logged in the audit trail.")) {
      return;
    }
    setCancelling(true);
    try {
      setOrder(await cancelOrder(id, reason.trim()));
      setReason("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cancel failed");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <AdminShell>
      <Link href="/orders" className="text-sm text-orange-600 font-medium">← Back to Orders</Link>
      {error && <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
      {!order ? (
        <div className="mt-4 text-sm text-slate-500">Loading order...</div>
      ) : (
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex justify-between items-start">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">{order.order_number}</h1>
                  <p className="text-sm text-slate-500">{order.merchant_name_snapshot}</p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-orange-50 text-orange-700">
                  {order.status.replace(/_/g, " ")}
                </span>
              </div>
              <div className="mt-4 text-sm text-slate-700">
                <div><span className="font-semibold">Address:</span> {order.address_line_snapshot}, {order.city_snapshot} - {order.pincode_snapshot}</div>
                {order.assigned_rider && (
                  <div className="mt-1">
                    <span className="font-semibold">Assigned Rider:</span> {order.assigned_rider.name} ({order.assigned_rider.phone_number}) — {order.assigned_rider.assignment_status}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="font-semibold text-slate-900 mb-3">Items</h2>
              <div className="space-y-2 text-sm">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span>{item.quantity} × {item.product_name_snapshot} ({item.variant_name_snapshot})</span>
                    <span className="font-medium">₹{item.line_total}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-slate-900 mt-3 pt-3 border-t border-slate-100">
                <span>Total ({order.payment_method.toUpperCase()})</span>
                <span>₹{order.total_amount}</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="font-semibold text-slate-900 mb-3">Status Timeline</h2>
              <ul className="space-y-3 text-sm">
                {order.status_history.map((h) => (
                  <li key={h.id} className="flex gap-3">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500 mt-1.5" />
                    <div>
                      <div className="font-semibold uppercase text-slate-800">{h.status.replace(/_/g, " ")}</div>
                      {h.note && <div className="text-slate-600">{h.note}</div>}
                      <div className="text-xs text-slate-400">{new Date(h.changed_at).toLocaleString()}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 h-fit">
            <h2 className="font-semibold text-slate-900 mb-2">Admin Moderation</h2>
            {order.status === "delivered" || order.status === "cancelled" ? (
              <p className="text-sm text-slate-500">Order is {order.status} and cannot be cancelled.</p>
            ) : (
              <div className="space-y-3">
                <textarea
                  rows={3}
                  placeholder="Reason for force cancel..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
                />
                <button
                  disabled={cancelling}
                  onClick={handleCancel}
                  className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold py-2 rounded-lg text-sm"
                >
                  {cancelling ? "Cancelling..." : "Force Cancel Order"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
