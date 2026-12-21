"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { createCoupon, deactivateCoupon, fetchCoupons, updateCoupon } from "@/lib/api";
import { Coupon } from "@/lib/types";

const EMPTY = {
  code: "",
  discount_type: "percentage" as "percentage" | "flat",
  discount_value: "",
  min_order_value: "0",
  max_discount_cap: "",
  valid_until: "",
  usage_limit_per_user: "1",
  total_usage_limit: "",
};

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setCoupons(await fetchCoupons());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load coupons");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createCoupon({
        code: form.code,
        discount_type: form.discount_type,
        discount_value: form.discount_value,
        min_order_value: form.min_order_value || "0",
        max_discount_cap: form.max_discount_cap || null,
        valid_until: form.valid_until ? new Date(form.valid_until).toISOString() : null,
        usage_limit_per_user: Number(form.usage_limit_per_user) || 1,
        total_usage_limit: form.total_usage_limit ? Number(form.total_usage_limit) : null,
      });
      setForm(EMPTY);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create coupon");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (c: Coupon) => {
    try {
      if (c.is_active) await deactivateCoupon(c.id);
      else await updateCoupon(c.id, { is_active: true });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  const input = "border border-slate-300 rounded-lg px-3 py-2 text-sm w-full";

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Coupons</h1>
        <p className="text-sm text-slate-500">Platform-wide discount codes valid at every store.</p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white border border-slate-200 rounded-xl p-5 mb-6 grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <input required placeholder="CODE (e.g. FIRST10)" value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} className={input} />
        <select value={form.discount_type} onChange={(e) => set("discount_type", e.target.value)} className={input}>
          <option value="percentage">Percentage %</option>
          <option value="flat">Flat ₹</option>
        </select>
        <input required type="number" step="0.01" min="0.01" placeholder="Discount value" value={form.discount_value} onChange={(e) => set("discount_value", e.target.value)} className={input} />
        <input type="number" step="0.01" min="0" placeholder="Min order ₹" value={form.min_order_value} onChange={(e) => set("min_order_value", e.target.value)} className={input} />
        <input type="number" step="0.01" min="0" placeholder="Max discount cap ₹ (optional)" value={form.max_discount_cap} onChange={(e) => set("max_discount_cap", e.target.value)} className={input} />
        <input type="datetime-local" title="Valid until" value={form.valid_until} onChange={(e) => set("valid_until", e.target.value)} className={input} />
        <input type="number" min="1" placeholder="Uses per customer" value={form.usage_limit_per_user} onChange={(e) => set("usage_limit_per_user", e.target.value)} className={input} />
        <input type="number" min="1" placeholder="Total uses (optional)" value={form.total_usage_limit} onChange={(e) => set("total_usage_limit", e.target.value)} className={input} />
        <button disabled={saving} className="col-span-2 lg:col-span-4 px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-50">
          {saving ? "Creating..." : "Create coupon"}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {coupons.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No coupons yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-left">
              <tr>
                <th className="px-5 py-3 font-medium">Code</th>
                <th className="px-5 py-3 font-medium">Discount</th>
                <th className="px-5 py-3 font-medium">Min order</th>
                <th className="px-5 py-3 font-medium">Used</th>
                <th className="px-5 py-3 font-medium">Expires</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3 font-semibold text-slate-900">{c.code}</td>
                  <td className="px-5 py-3">
                    {c.discount_type === "percentage" ? `${Number(c.discount_value)}%` : `₹${c.discount_value}`}
                    {c.max_discount_cap && <span className="text-xs text-slate-500"> (cap ₹{c.max_discount_cap})</span>}
                  </td>
                  <td className="px-5 py-3">₹{c.min_order_value}</td>
                  <td className="px-5 py-3">
                    {c.usage_count}
                    {c.total_usage_limit ? ` / ${c.total_usage_limit}` : ""}
                  </td>
                  <td className="px-5 py-3 text-slate-600">
                    {c.valid_until ? new Date(c.valid_until).toLocaleDateString() : "Never"}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${c.is_active ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"}`}>
                      {c.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button onClick={() => toggle(c)} className="text-sm font-medium text-orange-600 hover:underline">
                      {c.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AdminShell>
  );
}
