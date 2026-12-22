"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { checkServiceZone, createAddress, errMsg, updateAddress } from "@/lib/api";
import type { AddressLabel, CustomerAddress } from "@/lib/types";
import { Spinner } from "./ui";

const input = "mt-1 h-12 w-full rounded-xl border-2 border-line bg-white px-3 text-sm outline-none focus:border-brand";

/** Create / edit a delivery address. The pincode is checked against service zones (same rule as the mobile app). */
export function AddressForm({ existing, onSaved, onCancel }: { existing?: CustomerAddress | null; onSaved: (a: CustomerAddress) => void; onCancel: () => void }) {
  const [label, setLabel] = useState<AddressLabel>(existing?.label ?? "home");
  const [line, setLine] = useState(existing?.address_line ?? "");
  const [landmark, setLandmark] = useState(existing?.landmark ?? "");
  const [city, setCity] = useState(existing?.city ?? "Tamkuhi Raj");
  const [pincode, setPincode] = useState(existing?.pincode ?? "");
  const [isDefault, setIsDefault] = useState(existing?.is_default ?? false);
  const [zone, setZone] = useState<{ ok: boolean; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setZone(null);
    if (!/^\d{6}$/.test(pincode)) return;
    setChecking(true);
    const t = setTimeout(async () => {
      try {
        const r = await checkServiceZone(pincode);
        setZone(r.serviceable && r.zone ? { ok: true, text: `Deliverable via ${r.zone.name}` } : { ok: false, text: "Not serviceable in this area yet." });
      } catch (e) {
        setZone({ ok: false, text: errMsg(e, "Could not verify the pincode.") });
      }
      setChecking(false);
    }, 400);
    return () => { clearTimeout(t); setChecking(false); };
  }, [pincode]);

  const save = async () => {
    setError("");
    if (!line.trim()) return setError("Please enter the street / house address.");
    if (!city.trim()) return setError("Please enter your city.");
    if (!/^\d{6}$/.test(pincode)) return setError("Please enter a valid 6-digit pincode.");
    if (zone && !zone.ok) return setError("We don't deliver to this pincode yet.");
    setSaving(true);
    try {
      const payload = { label, address_line: line.trim(), landmark: landmark.trim(), city: city.trim(), pincode, is_default: isDefault };
      onSaved(existing ? await updateAddress(existing.id, payload) : await createAddress(payload));
    } catch (e) {
      setError(errMsg(e, "Could not save the address."));
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-card bg-white p-4 shadow-card">
      <div className="flex gap-2">
        {(["home", "work", "other"] as AddressLabel[]).map((l) => (
          <button key={l} type="button" onClick={() => setLabel(l)} className={`min-h-10 flex-1 rounded-full border-2 text-sm font-bold capitalize ${label === l ? "border-brand bg-brand text-white" : "border-line"}`}>{l}</button>
        ))}
      </div>
      <label className="block text-sm font-semibold">House / street<input className={input} value={line} onChange={(e) => setLine(e.target.value)} placeholder="Flat, building, street" /></label>
      <label className="block text-sm font-semibold">Landmark (optional)<input className={input} value={landmark} onChange={(e) => setLandmark(e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-semibold">City<input className={input} value={city} onChange={(e) => setCity(e.target.value)} /></label>
        <label className="block text-sm font-semibold">Pincode<input className={input} inputMode="numeric" value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6 digits" /></label>
      </div>
      {checking && <p className="flex items-center gap-2 text-sm text-ink-soft"><Spinner className="h-4 w-4" /> Checking delivery area…</p>}
      {zone && !checking && (
        <p className={`flex items-center gap-1.5 text-sm font-semibold ${zone.ok ? "text-success" : "text-danger"}`}>
          {zone.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />} {zone.text}
        </p>
      )}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="h-4 w-4 accent-brand" /> Make this my default address</label>
      {error && <p className="text-sm font-semibold text-danger">{error}</p>}
      <div className="flex gap-3">
        <button type="button" onClick={onCancel} className="min-h-12 flex-1 rounded-2xl border-2 border-line font-bold">Cancel</button>
        <button type="button" onClick={save} disabled={saving} className="flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark disabled:opacity-60">{saving ? <Spinner /> : "Save address"}</button>
      </div>
    </div>
  );
}
