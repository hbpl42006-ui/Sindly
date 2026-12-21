"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PortalShell } from "@/components/PortalShell";
import { fetchOrders, updateOrderStatus } from "@/lib/api";
import { MerchantOrder, OrderStatus } from "@/lib/types";

const STATUS_FILTERS: { label: string; value: string }[] = [
  { label: "All", value: "" },
  { label: "Placed", value: "placed" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Preparing", value: "preparing" },
  { label: "Ready", value: "ready" },
  { label: "Out for Delivery", value: "out_for_delivery" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
];

export default function OrdersPage() {
  const [orders, setOrders] = useState<MerchantOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<MerchantOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchOrders(statusFilter || undefined);
      setOrders(list);
      setSelected((prev) =>
        prev ? list.find((o) => o.id === prev.id) ?? null : list[0] ?? null
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (order: MerchantOrder, next: OrderStatus) => {
    setUpdating(true);
    setError(null);
    try {
      const updated = await updateOrderStatus(order.id, next);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setSelected(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update status.");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <PortalShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
        <p className="text-sm text-slate-500">
          Filter orders and move them through valid status transitions.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value || "all"}
            onClick={() => setStatusFilter(f.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
              statusFilter === f.value
                ? "bg-orange-600 text-white border-orange-600"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Loading orders...</div>
          ) : orders.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">No orders found.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Qty</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => setSelected(order)}
                    className={`cursor-pointer ${
                      selected?.id === order.id
                        ? "bg-orange-50"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {order.order_number}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {order.total_quantity}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      ₹{order.total_amount}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 uppercase">
                        {order.status.replace(/_/g, " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 h-fit">
          {!selected ? (
            <div className="text-sm text-slate-500">
              Select an order to view details.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="text-xs text-slate-500">Order</div>
                <div className="font-bold text-slate-900">
                  {selected.order_number}
                </div>
                <div className="text-xs text-orange-700 font-semibold uppercase mt-1">
                  {selected.status.replace(/_/g, " ")} ·{" "}
                  {selected.payment_method.toUpperCase()} ({selected.payment_status})
                </div>
              </div>

              {selected.allowed_next_statuses.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-600 uppercase mb-2">
                    Update Status
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selected.allowed_next_statuses.map((next) => (
                      <button
                        key={next}
                        disabled={updating}
                        onClick={() => handleStatusChange(selected, next)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition ${
                          next === "cancelled"
                            ? "bg-red-600 hover:bg-red-700"
                            : "bg-orange-600 hover:bg-orange-700"
                        } disabled:opacity-50`}
                      >
                        Mark {next.replace(/_/g, " ")}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-slate-100 pt-3">
                <div className="text-xs font-semibold text-slate-600 uppercase mb-1">
                  Delivery Address
                </div>
                <div className="text-sm text-slate-800">
                  {selected.address_line_snapshot}
                </div>
                <div className="text-xs text-slate-500">
                  {selected.city_snapshot} - {selected.pincode_snapshot}
                </div>
                {selected.customer_phone && (
                  <div className="text-xs text-slate-500 mt-1">
                    Phone: {selected.customer_phone}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 pt-3">
                <div className="text-xs font-semibold text-slate-600 uppercase mb-2">
                  Items
                </div>
                <div className="space-y-1.5">
                  {selected.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between text-sm text-slate-700"
                    >
                      <span>
                        {item.quantity} × {item.product_name_snapshot} (
                        {item.variant_name_snapshot})
                      </span>
                      <span className="font-medium">₹{item.line_total}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between font-bold text-slate-900 mt-3 pt-2 border-t border-slate-100">
                  <span>Total</span>
                  <span>₹{selected.total_amount}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </PortalShell>
  );
}
