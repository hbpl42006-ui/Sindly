"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, MapPin, Pencil, Trash2 } from "lucide-react";
import { AddressForm } from "@/components/AddressForm";
import { RequireAuth } from "@/components/RequireAuth";
import { EmptyState, Skeleton, useToast } from "@/components/ui";
import { deleteAddress, errMsg, fetchAddresses, setDefaultAddress } from "@/lib/api";
import type { CustomerAddress } from "@/lib/types";

function Addresses() {
  const toast = useToast();
  const [list, setList] = useState<CustomerAddress[] | null>(null);
  const [form, setForm] = useState<{ existing: CustomerAddress | null } | null>(null);
  const load = useCallback(() => fetchAddresses().then(setList).catch((e) => { toast(errMsg(e), "err"); setList([]); }), [toast]);
  useEffect(() => { load(); }, [load]);

  if (!list) return <div className="mx-auto max-w-2xl space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <Link href="/account" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-ink-soft"><ChevronLeft size={18} /> Account</Link>
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Saved addresses</h1>{!form && <button onClick={() => setForm({ existing: null })} className="min-h-11 rounded-2xl bg-brand px-4 text-sm font-bold text-white">+ Add address</button>}</div>
      {form && <AddressForm existing={form.existing} onCancel={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
      {list.length === 0 && !form ? (
        <EmptyState icon={<MapPin size={44} />} title="No saved addresses" text="Add where you want your orders delivered." />
      ) : (
        list.map((a) => (
          <div key={a.id} className="rounded-card bg-white p-4 shadow-card">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><p className="font-bold">{a.label.toUpperCase()}{a.is_default && <span className="ml-2 rounded-full bg-success-soft px-2 py-0.5 text-[11px] text-success">Default</span>}</p><p className="text-sm text-ink-soft">{a.address_line}{a.landmark ? `, near ${a.landmark}` : ""}</p><p className="text-xs text-muted">{a.city} - {a.pincode}{a.zone_name ? ` · ${a.zone_name}` : ""}</p></div>
              <div className="flex shrink-0 gap-1">
                <button aria-label="Edit" onClick={() => setForm({ existing: a })} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-brand-soft"><Pencil size={16} /></button>
                <button aria-label="Delete" onClick={async () => { if (!window.confirm("Delete this address?")) return; try { await deleteAddress(a.id); load(); } catch (e) { toast(errMsg(e, "Could not delete the address."), "err"); } }} className="flex h-10 w-10 items-center justify-center rounded-full text-danger hover:bg-danger-soft"><Trash2 size={16} /></button>
              </div>
            </div>
            {!a.is_default && <button onClick={async () => { try { await setDefaultAddress(a.id); load(); } catch (e) { toast(errMsg(e), "err"); } }} className="mt-2 min-h-9 text-sm font-bold text-brand">Set as default</button>}
          </div>
        ))
      )}
    </div>
  );
}
export default function Page() { return <RequireAuth><Addresses /></RequireAuth>; }
