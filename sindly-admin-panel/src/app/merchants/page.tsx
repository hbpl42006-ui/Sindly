"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import {
  onboardMerchant,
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
  const [showForm, setShowForm] = useState(false);
  const [description, setDescription] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [created, setCreated] = useState<{ store: string; email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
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
    if (!name.trim() || !zoneId) return;
    setAdding(true);
    setError(null);
    try {
      const r = await onboardMerchant({
        name: name.trim(),
        description: description.trim(),
        address_line: addressLine.trim(),
        zone: Number(zoneId),
        owner_email: ownerEmail.trim(),
        owner_name: ownerName.trim(),
      });
      setCreated({ store: r.merchant.name, email: r.owner.email, password: r.generated_password });
      setCopied(false);
      setShowForm(false);
      setName("");
      setDescription("");
      setAddressLine("");
      setOwnerEmail("");
      setOwnerName("");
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

      <div className="mb-6">
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700"
        >
          + Add Merchant
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleAdd} className="bg-white rounded-xl w-full max-w-lg p-6 space-y-3 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-slate-900">Merchant Onboarding</h2>
            <p className="text-xs text-slate-500">Creates the store and its first owner login. A strong password is generated and shown once.</p>
            <Field label="Store name *"><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sharma Kirana Store" className={inputCls} /></Field>
            <Field label="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} /></Field>
            <Field label="Address"><input value={addressLine} onChange={(e) => setAddressLine(e.target.value)} className={inputCls} /></Field>
            <Field label="Zone *">
              <select required value={zoneId} onChange={(e) => setZoneId(e.target.value)} className={`${inputCls} bg-white`}>
                {zones.map((z) => (<option key={z.id} value={z.id}>{z.name}</option>))}
              </select>
            </Field>
            <div className="pt-2 border-t border-slate-200 text-sm font-semibold text-slate-900">Owner login</div>
            <Field label="Owner email *"><input required type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} className={inputCls} /></Field>
            <Field label="Owner name"><input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className={inputCls} /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-300 rounded-lg text-sm">Cancel</button>
              <button type="submit" disabled={adding} className="px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-60">
                {adding ? "Creating..." : "Create merchant"}
              </button>
            </div>
          </form>
        </div>
      )}

      {created && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6 space-y-3">
            <h2 className="text-lg font-bold text-green-700">{created.store} created</h2>
            <p className="text-sm text-slate-600">Share these login details with the merchant. <b>The password is shown only once</b> and is stored hashed.</p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 font-mono text-sm space-y-1 break-all">
              <div>Email: {created.email}</div>
              <div>Password: {created.password}</div>
            </div>
            <div className="flex justify-between">
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(`Email: ${created.email}\nPassword: ${created.password}`);
                  setCopied(true);
                }}
                className="px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-lg"
              >
                {copied ? "Copied ✓" : "Copy credentials"}
              </button>
              <button onClick={() => setCreated(null)} className="px-4 py-2 border border-slate-300 rounded-lg text-sm">Done</button>
            </div>
          </div>
        </div>
      )}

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

const inputCls = "w-full border border-slate-300 rounded-lg px-3 py-2 text-sm";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-slate-600 mb-1">{label}</span>
      {children}
    </label>
  );
}
