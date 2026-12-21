"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import {
  createMerchant,
  fetchMerchants,
  fetchZones,
  updateMerchantStatus,
} from "@/lib/api";
import { AdminMerchant, AdminZone } from "@/lib/types";

export default function MerchantsPage() {
  const [merchants, setMerchants] = useState<AdminMerchant[]>([]);
  const [zones, setZones] = useState<AdminZone[]>([]);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [mList, zList] = await Promise.all([
        fetchMerchants({ search: search.trim() || undefined }),
        fetchZones(),
      ]);
      setMerchants(mList);
      setZones(zList);
      if (zList.length > 0 && !zoneId) {
        setZoneId(String(zList[0].id));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load merchants");
    }
  }, [search, zoneId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    setError(null);
    try {
      await createMerchant({
        name: name.trim(),
        address_line: addressLine.trim(),
        zone: zoneId ? Number(zoneId) : null,
      });
      setName("");
      setAddressLine("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add merchant");
    } finally {
      setAdding(false);
    }
  };

  const toggleStatus = async (m: AdminMerchant) => {
    const next = m.status === "active" ? "suspended" : "active";
    const reason =
      next === "suspended"
        ? "Suspended via admin panel"
        : "Reactivated via admin panel";
    try {
      await updateMerchantStatus(m.id, next, reason);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Status update failed");
    }
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Merchants</h1>
          <p className="text-sm text-slate-500">
            Add, suspend, or reactivate stores across the platform.
          </p>
        </div>
        <input
          placeholder="Search merchants..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white w-64"
        />
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Inline Add Merchant form (matches Categories page) */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-xl p-4 mb-6 flex flex-wrap gap-3 items-end"
      >
        <div className="flex-1 min-w-48">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Store Name
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sharma Kirana Store"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="flex-1 min-w-48">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Address (optional)
          </label>
          <input
            value={addressLine}
            onChange={(e) => setAddressLine(e.target.value)}
            placeholder="e.g. 12 Hazratganj Rd"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="w-44">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Zone
          </label>
          <select
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={adding}
          className="px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-60"
        >
          {adding ? "Adding..." : "+ Add Merchant"}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-left">
            <tr>
              <th className="px-5 py-3 font-medium">Name</th>
              <th className="px-5 py-3 font-medium">Zone</th>
              <th className="px-5 py-3 font-medium">Orders</th>
              <th className="px-5 py-3 font-medium">Revenue</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {merchants.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-medium text-slate-900">
                  <Link
                    href={`/merchants/${m.id}`}
                    className="text-orange-600 hover:underline"
                  >
                    {m.name}
                  </Link>
                </td>
                <td className="px-5 py-3 text-slate-600">{m.zone_name || "-"}</td>
                <td className="px-5 py-3 text-slate-600">{m.total_orders}</td>
                <td className="px-5 py-3 font-medium text-slate-900">
                  ₹{m.total_revenue}
                </td>
                <td className="px-5 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold uppercase ${
                      m.status === "active"
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {m.status}
                  </span>
                </td>
                <td className="px-5 py-3 text-right">
                  <button
                    onClick={() => toggleStatus(m)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold text-white ${
                      m.status === "active"
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-green-600 hover:bg-green-700"
                    }`}
                  >
                    {m.status === "active" ? "Suspend" : "Reactivate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
