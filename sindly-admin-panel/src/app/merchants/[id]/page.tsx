"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { createMerchantStaff, fetchMerchantDetail, resetMerchantStaffPassword } from "@/lib/api";
import { AdminMerchantDetail } from "@/lib/types";

export default function MerchantDetailPage() {
  const params = useParams();
  const id = Number(params.id);
  const [merchant, setMerchant] = useState<AdminMerchantDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [credential, setCredential] = useState<{ email: string; password: string } | null>(null);

  const load = React.useCallback(() => {
    fetchMerchantDetail(id)
      .then(setMerchant)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load merchant"));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const r = await createMerchantStaff(id, {
        email: email.trim(),
        name: name.trim(),
        role: "owner",
        password: password || undefined,
      });
      setCredential({ email: r.email, password: r.generated_password ?? password });
      setEmail("");
      setName("");
      setPassword("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create login");
    } finally {
      setCreating(false);
    }
  };

  const handleReset = async (staffId: number) => {
    if (!confirm("Reset this merchant's password? The old password stops working.")) return;
    try {
      const r = await resetMerchantStaffPassword(id, staffId);
      setCredential({ email: r.email, password: r.generated_password });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    }
  };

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
                    <li key={s.id} className="flex justify-between items-center gap-2">
                      <span>{s.name} ({s.email})</span>
                      <span className="flex items-center gap-3">
                        <span className="text-xs font-semibold uppercase text-slate-500">{s.role}</span>
                        <button onClick={() => handleReset(s.id)} className="text-xs text-orange-600 font-medium hover:underline">
                          Reset password
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {credential && (
                <div className="mt-4 p-3 rounded-lg bg-green-50 border border-green-200 text-sm">
                  <div className="font-semibold text-green-800">Login credentials (shown once — copy now)</div>
                  <div className="mt-1 font-mono text-slate-900">Email: {credential.email}</div>
                  <div className="font-mono text-slate-900">Password: {credential.password}</div>
                  <button onClick={() => setCredential(null)} className="mt-2 text-xs text-slate-600 underline">Dismiss</button>
                </div>
              )}

              <form onSubmit={handleCreateStaff} className="mt-4 pt-4 border-t border-slate-200 space-y-2">
                <div className="text-sm font-semibold text-slate-900">Create merchant login</div>
                <input required type="email" placeholder="Login email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                <input placeholder="Owner name (optional)" value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                <input type="text" placeholder="Password (leave blank to auto-generate a strong one)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                <button disabled={creating} className="px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-50">
                  {creating ? "Creating..." : "Create login"}
                </button>
              </form>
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
