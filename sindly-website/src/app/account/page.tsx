"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Copy, Gift, LogOut, MapPin, Pencil, Receipt, Share2 } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Spinner, useToast } from "@/components/ui";
import { initials } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { errMsg, fetchMyReferral, updateProfile } from "@/lib/api";
import type { ReferralInfo } from "@/lib/types";

function Account() {
  const { user, setUser, logout } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [referral, setReferral] = useState<ReferralInfo | null>(null);
  const [editing, setEditing] = useState(false);
  const [first, setFirst] = useState(user?.first_name ?? "");
  const [last, setLast] = useState(user?.last_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchMyReferral().then(setReferral).catch(() => setReferral(null)); }, []);
  if (!user) return null;
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || "Sindly customer";

  const save = async () => {
    setSaving(true);
    try { setUser(await updateProfile({ first_name: first.trim(), last_name: last.trim(), email: email.trim() })); setEditing(false); toast("Profile updated"); }
    catch (e) { toast(errMsg(e, "Could not update your profile."), "err"); }
    setSaving(false);
  };
  const share = async () => {
    if (!referral) return;
    const text = referral.share_message || `Join me on Sindly! Use my code ${referral.code}.`;
    const url = referral.link;
    if (navigator.share) { try { await navigator.share({ title: "Sindly", text, url }); return; } catch { /* cancelled */ } }
    await navigator.clipboard.writeText(url ? `${text} ${url}` : text).catch(() => {});
    toast("Referral message copied");
  };
  const row = "tap flex min-h-16 items-center gap-3 rounded-card bg-white p-4 shadow-card";
  const icon = (c: string, bg: string, n: React.ReactNode) => <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ background: bg, color: c }}>{n}</span>;
  const input = "mt-1 h-12 w-full rounded-xl border-2 border-line px-3 text-sm outline-none focus:border-brand";

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <section className="flex items-center gap-4 rounded-card bg-white p-5 shadow-card">
        <div aria-hidden className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-xl font-extrabold text-white shadow-raised">{initials(name)}</div>
        <div className="min-w-0 flex-1"><p className="truncate text-xl font-extrabold">{name}</p><p className="text-sm text-ink-soft">{user.phone_number || user.email}{user.phone_verified || user.email_verified ? " · Verified" : ""}</p>{user.phone_number && user.email && <p className="truncate text-xs text-ink-soft">{user.email}</p>}</div>
        <button onClick={() => setEditing((e) => !e)} className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand" aria-label="Edit profile"><Pencil size={18} /></button>
      </section>

      {editing && (
        <section className="space-y-3 rounded-card bg-white p-5 shadow-card">
          <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">First name<input className={input} value={first} onChange={(e) => setFirst(e.target.value)} /></label><label className="text-sm font-semibold">Last name<input className={input} value={last} onChange={(e) => setLast(e.target.value)} /></label></div>
          <label className="block text-sm font-semibold">Email<input type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <div className="flex gap-3"><button onClick={() => setEditing(false)} className="min-h-12 flex-1 rounded-2xl border-2 border-line font-bold">Cancel</button><button onClick={save} disabled={saving} className="flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-brand font-bold text-white">{saving ? <Spinner /> : "Save"}</button></div>
        </section>
      )}

      <Link href="/orders" className={row}>{icon("#E85A00", "#FFF0E6", <Receipt size={20} />)}<span className="flex-1"><span className="block font-bold">My orders</span><span className="text-xs text-ink-soft">View order history &amp; status</span></span><ChevronRight size={20} className="text-muted" /></Link>
      <Link href="/account/addresses" className={row} id="addresses">{icon("#1BA672", "#E6F6EF", <MapPin size={20} />)}<span className="flex-1"><span className="block font-bold">Saved addresses</span><span className="text-xs text-ink-soft">Add or manage delivery addresses</span></span><ChevronRight size={20} className="text-muted" /></Link>

      {referral && (
        <section className="rounded-card bg-white p-4 shadow-card">
          <div className="flex items-center gap-3">{icon("#D6336C", "#FCEBF3", <Gift size={20} />)}<div><p className="font-bold">Refer &amp; Earn</p><p className="text-xs text-ink-soft">You both get ₹50 off after their first delivered order. {referral.completed_referrals} friend(s) joined.</p></div></div>
          <div className="mt-3 flex items-center gap-2">
            <code className="flex-1 rounded-xl bg-brand-soft px-4 py-3 text-center text-lg font-extrabold tracking-widest text-brand-dark">{referral.code}</code>
            <button onClick={() => navigator.clipboard.writeText(referral.code).then(() => toast("Code copied"))} className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line" aria-label="Copy code"><Copy size={18} /></button>
            <button onClick={share} className="flex h-12 items-center gap-2 rounded-xl bg-brand px-4 font-bold text-white"><Share2 size={18} /> Share</button>
          </div>
        </section>
      )}

      <button onClick={() => { logout(); router.replace("/"); }} className="tap flex min-h-13 w-full items-center justify-center gap-2 rounded-card bg-danger-soft font-bold text-danger"><LogOut size={18} /> Log out</button>
    </div>
  );
}
export default function AccountPage() { return <RequireAuth><Account /></RequireAuth>; }
