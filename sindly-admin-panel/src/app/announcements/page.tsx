"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import {
  createAnnouncement,
  deleteAnnouncement,
  fetchAnnouncements,
  fetchZones,
  updateAnnouncement,
} from "@/lib/api";
import { AdminZone, Announcement } from "@/lib/types";

const EMPTY = { title: "", message: "", image_url: "", target_audience: "all", zone: "", valid_until: "" };

export default function AnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [zones, setZones] = useState<AdminZone[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [a, z] = await Promise.all([fetchAnnouncements(), fetchZones()]);
      setItems(a);
      setZones(z);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const payload = {
      title: form.title,
      message: form.message,
      image_url: form.image_url,
      target_audience: form.target_audience as "all" | "specific_zone",
      zone: form.target_audience === "specific_zone" && form.zone ? Number(form.zone) : null,
      valid_until: form.valid_until ? new Date(form.valid_until).toISOString() : null,
    };
    try {
      if (editId) await updateAnnouncement(editId, payload);
      else await createAnnouncement(payload);
      setForm(EMPTY);
      setEditId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    }
  };

  const edit = (a: Announcement) => {
    setEditId(a.id);
    setForm({
      title: a.title,
      message: a.message,
      image_url: a.image_url,
      target_audience: a.target_audience,
      zone: a.zone ? String(a.zone) : "",
      valid_until: a.valid_until ? a.valid_until.slice(0, 16) : "",
    });
  };

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    }
  };

  const input = "border border-slate-300 rounded-lg px-3 py-2 text-sm w-full";

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Announcements</h1>
        <p className="text-sm text-slate-500">Banners shown at the top of the customer app home screen.</p>
      </div>
      {error && <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

      <form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-5 mb-6 grid grid-cols-2 gap-3">
        <input required placeholder="Title" value={form.title} onChange={(e) => set("title", e.target.value)} className={input} />
        <input placeholder="Image URL (optional)" value={form.image_url} onChange={(e) => set("image_url", e.target.value)} className={input} />
        <textarea required placeholder="Message" value={form.message} onChange={(e) => set("message", e.target.value)} className={`${input} col-span-2`} rows={2} />
        <select value={form.target_audience} onChange={(e) => set("target_audience", e.target.value)} className={input}>
          <option value="all">All zones</option>
          <option value="specific_zone">Specific zone</option>
        </select>
        <select disabled={form.target_audience !== "specific_zone"} value={form.zone} onChange={(e) => set("zone", e.target.value)} className={input}>
          <option value="">Select zone…</option>
          {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
        <input type="datetime-local" title="Valid until" value={form.valid_until} onChange={(e) => set("valid_until", e.target.value)} className={input} />
        <div className="flex gap-2">
          <button className="flex-1 px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700">
            {editId ? "Save changes" : "Create banner"}
          </button>
          {editId && (
            <button type="button" onClick={() => { setEditId(null); setForm(EMPTY); }} className="px-4 py-2 border border-slate-300 rounded-lg text-sm">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {items.length === 0 && <div className="p-6 text-sm text-slate-500">No announcements yet.</div>}
        {items.map((a) => (
          <div key={a.id} className="p-4 flex items-start justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">{a.title}</div>
              <div className="text-sm text-slate-600">{a.message}</div>
              <div className="text-xs text-slate-500 mt-1">
                {a.target_audience === "all" ? "All zones" : `Zone: ${a.zone_name}`} ·{" "}
                {a.valid_until ? `until ${new Date(a.valid_until).toLocaleString()}` : "no expiry"}
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm shrink-0">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${a.is_active ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"}`}>
                {a.is_active ? "Active" : "Inactive"}
              </span>
              <button onClick={() => run(() => updateAnnouncement(a.id, { is_active: !a.is_active }))} className="text-orange-600 font-medium">
                {a.is_active ? "Deactivate" : "Activate"}
              </button>
              <button onClick={() => edit(a)} className="text-slate-700 font-medium">Edit</button>
              <button onClick={() => { if (confirm("Delete this announcement?")) run(() => deleteAnnouncement(a.id)); }} className="text-red-600 font-medium">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
