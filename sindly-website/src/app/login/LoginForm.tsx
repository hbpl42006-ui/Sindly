"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { guest, errMsg, requestOtp, verifyOtp } from "@/lib/api";

export function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next");
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const { user, completeLogin } = useAuth();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [digits, setDigits] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [normalized, setNormalized] = useState("");

  useEffect(() => { if (user) router.replace(dest); }, [user, dest, router]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    setError(""); setBusy(true);
    try {
      const r = await requestOtp(digits); // same payload as the mobile app; server normalises the number
      setNormalized(r.phone_number);
      setStep("otp"); setOtp(""); setCooldown(r.resend_cooldown_seconds || 30);
      setInfo(`We sent a 6-digit code to ${r.phone_number || `+91 ${digits}`}`);
    } catch (e) { setError(errMsg(e, "Could not send the OTP.")); }
    setBusy(false);
  };
  const verify = async () => {
    setError(""); setBusy(true);
    try {
      const res = await verifyOtp(normalized || digits, otp, guest.id());
      await completeLogin(res);
      router.replace(dest);
    } catch (e) { setError(errMsg(e, "Invalid or expired OTP.")); setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-raised sm:p-8">
      <h1 className="text-2xl font-extrabold">Login or sign up</h1>
      <p className="mt-1 text-sm text-ink-soft">Enter your mobile number to continue. New here? We&apos;ll create your account automatically.</p>
      {step === "phone" ? (
        <form className="mt-6" onSubmit={(e) => { e.preventDefault(); if (digits.length === 10) send(); }}>
          <label className="text-sm font-semibold" htmlFor="phone">Mobile number</label>
          <div className="mt-1 flex h-13 overflow-hidden rounded-2xl border-2 border-line focus-within:border-brand">
            <span className="flex items-center bg-canvas px-4 font-semibold text-ink-soft">+91</span>
            <input id="phone" autoFocus inputMode="numeric" autoComplete="tel-national" value={digits} onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="10-digit number" className="min-w-0 flex-1 px-3 outline-none" />
          </div>
          {error && <p className="mt-2 text-sm font-semibold text-danger">{error}</p>}
          <button disabled={digits.length !== 10 || busy} className="tap mt-5 flex min-h-13 w-full items-center justify-center rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark disabled:opacity-50">{busy ? <Spinner /> : "Send OTP"}</button>
        </form>
      ) : (
        <form className="mt-6" onSubmit={(e) => { e.preventDefault(); if (otp.length >= 4) verify(); }}>
          <p className="text-sm text-ink-soft">{info}</p>
          <label className="mt-3 block text-sm font-semibold" htmlFor="otp">Enter OTP</label>
          <input id="otp" autoFocus inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="••••••" className="mt-1 h-13 w-full rounded-2xl border-2 border-line px-4 text-center text-xl font-bold tracking-[0.5em] outline-none focus:border-brand" />
          {error && <p className="mt-2 text-sm font-semibold text-danger">{error}</p>}
          <button disabled={otp.length < 4 || busy} className="tap mt-5 flex min-h-13 w-full items-center justify-center rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark disabled:opacity-50">{busy ? <Spinner /> : "Verify & continue"}</button>
          <div className="mt-4 flex justify-between text-sm">
            <button type="button" onClick={() => { setStep("phone"); setError(""); }} className="font-semibold text-ink-soft">Change number</button>
            <button type="button" disabled={cooldown > 0 || busy} onClick={send} className="font-semibold text-brand disabled:text-muted">{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}</button>
          </div>
        </form>
      )}
      <p className="mt-6 text-center text-xs text-muted">By continuing you agree to our <a href="/terms" className="underline">Terms</a> and <a href="/privacy" className="underline">Privacy Policy</a>.</p>
    </div>
  );
}
