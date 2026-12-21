"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { createRider, fetchRiders, fetchZones, verifyRider } from "@/lib/api";
import { AdminRider, AdminZone } from "@/lib/types";

export default function RidersPage() {
  const [riders, setRiders] = useState<AdminRider[]>([]);
  const [zones, setZones] = useState<AdminZone[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicleType, setVehicleType] = useState("bike");
  const [zoneId, setZoneId] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [rList, zList] = await Promise.all([fetchRiders(), fetchZones()]);
      setRiders(rList);
      setZones(zList);
      if (zList.length > 0 && !zoneId) {
        setZoneId(String(zList[0].id));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load riders");
    }
  }, [zoneId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setAdding(true);
    setError(null);
    try {
      await createRider({
        name: name.trim(),
        phone_number: phone.trim(),
        vehicle_type: vehicleType,
        zone: zoneId ? Number(zoneId) : null,
        verification_status: "approved",
      });
      setName("");
      setPhone("");
      setVehicleType("bike");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add rider");
    } finally {
      setAdding(false);
    }
  };

  const handleVerify = async (id: number, status: "approved" | "rejected") => {
    try {
      await verifyRider(id, status, `Marked ${status} by admin`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  };

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Riders</h1>
        <p className="text-sm text-slate-500">
          Add, approve, or reject delivery partners and monitor duty status.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Inline Add Rider form (matches Categories page) */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-xl p-4 mb-6 flex flex-wrap gap-3 items-end"
      >
        <div className="flex-1 min-w-40">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Rider Name
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Suresh Yadav"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="w-40">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Phone Number
          </label>
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 9876543210"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="w-32">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Vehicle
          </label>
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="bike">Bike</option>
            <option value="scooter">Scooter</option>
            <option value="bicycle">Bicycle</option>
            <option value="ev">EV</option>
          </select>
        </div>
        <div className="w-40">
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
          {adding ? "Adding..." : "+ Add Rider"}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-left">
            <tr>
              <th className="px-5 py-3 font-medium">Rider</th>
              <th className="px-5 py-3 font-medium">Phone</th>
              <th className="px-5 py-3 font-medium">Zone</th>
              <th className="px-5 py-3 font-medium">Duty</th>
              <th className="px-5 py-3 font-medium">Deliveries</th>
              <th className="px-5 py-3 font-medium">Verification</th>
              <th className="px-5 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {riders.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-medium text-slate-900">{r.name}</td>
                <td className="px-5 py-3 text-slate-600">{r.phone_number}</td>
                <td className="px-5 py-3 text-slate-600">{r.zone_name || "-"}</td>
                <td className="px-5 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      r.is_online
                        ? "bg-green-100 text-green-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {r.is_online ? "Online" : "Offline"}
                  </span>
                </td>
                <td className="px-5 py-3 text-slate-600">{r.total_deliveries}</td>
                <td className="px-5 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold uppercase ${
                      r.verification_status === "approved"
                        ? "bg-green-100 text-green-700"
                        : r.verification_status === "rejected"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {r.verification_status}
                  </span>
                </td>
                <td className="px-5 py-3 text-right space-x-2">
                  {r.verification_status !== "approved" && (
                    <button
                      onClick={() => handleVerify(r.id, "approved")}
                      className="px-3 py-1 rounded-lg text-xs font-semibold bg-green-600 text-white hover:bg-green-700"
                    >
                      Approve
                    </button>
                  )}
                  {r.verification_status !== "rejected" && (
                    <button
                      onClick={() => handleVerify(r.id, "rejected")}
                      className="px-3 py-1 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700"
                    >
                      Reject
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
