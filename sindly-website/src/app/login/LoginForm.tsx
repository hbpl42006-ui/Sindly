"use client";
import { MERCHANT_PORTAL_URL } from "@/lib/config";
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
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [normalized, setNormalized] = useState("");
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  useEffect(() => { if (user) router.replace(dest); }, [user, dest, router]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    setError(""); setBusy(true);
    try {
      const r = await requestOtp(email.trim().toLowerCase());
      setNormalized(r.email);
      setStep("otp"); setOtp(""); setCooldown(r.resend_cooldown_seconds || 30);
      setInfo(`OTP sent to your email. We sent a 6-digit code to ${r.email}.`);
    } catch (e) { setError(errMsg(e, "Could not send the OTP.")); }
    setBusy(false);
  };
  const verify = async () => {
    setError(""); setBusy(true);
    try {
      const res = await verifyOtp(normalized || email.trim().toLowerCase(), otp, guest.id());
      await completeLogin(res);
      router.replace(dest);
    } catch (e) { setError(errMsg(e, "Invalid or expired OTP.")); setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-raised sm:p-8">
      <h1 className="text-2xl font-extrabold">Login or sign up</h1>
      <p className="mt-1 text-sm text-ink-soft">Enter your email address to continue. New here? We&apos;ll create your account automatically.</p>
      {step === "email" ? (
        <form className="mt-6" onSubmit={(e) => { e.preventDefault(); if (validEmail) send(); }}>
          <label className="text-sm font-semibold" htmlFor="email">Email address</label>
          <input id="email" type="email" autoFocus autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1 h-13 w-full rounded-2xl border-2 border-line px-4 outline-none focus:border-brand" />
          {error && <p className="mt-2 text-sm font-semibold text-danger">{error}</p>}
          <button disabled={!validEmail || busy} className="tap mt-5 flex min-h-13 w-full items-center justify-center rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark disabled:opacity-50">{busy ? <Spinner /> : "Send OTP"}</button>
        </form>
      ) : (
        <form className="mt-6" onSubmit={(e) => { e.preventDefault(); if (otp.length >= 4) verify(); }}>
          <p className="text-sm text-ink-soft">{info} Can&apos;t find it? Check your spam folder.</p>
          <label className="mt-3 block text-sm font-semibold" htmlFor="otp">Enter OTP</label>
          <input id="otp" autoFocus inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="••••••" className="mt-1 h-13 w-full rounded-2xl border-2 border-line px-4 text-center text-xl font-bold tracking-[0.5em] outline-none focus:border-brand" />
          {error && <p className="mt-2 text-sm font-semibold text-danger">{error}</p>}
          <button disabled={otp.length < 4 || busy} className="tap mt-5 flex min-h-13 w-full items-center justify-center rounded-2xl bg-brand font-bold text-white hover:bg-brand-dark disabled:opacity-50">{busy ? <Spinner /> : "Verify & continue"}</button>
          <div className="mt-4 flex justify-between text-sm">
            <button type="button" onClick={() => { setStep("email"); setError(""); }} className="font-semibold text-ink-soft">Change email</button>
            <button type="button" disabled={cooldown > 0 || busy} onClick={send} className="font-semibold text-brand disabled:text-muted">{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}</button>
          </div>
        </form>
      )}
      <p className="mt-4 text-center text-sm"><a href={MERCHANT_PORTAL_URL} className="font-semibold text-brand hover:underline">Store owner? Merchant login →</a></p>
      <p className="mt-6 text-center text-xs text-muted">By continuing you agree to our <a href="/terms" className="underline">Terms</a> and <a href="/privacy" className="underline">Privacy Policy</a>.</p>
    </div>
  );
}
