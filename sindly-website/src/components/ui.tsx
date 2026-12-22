"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { KindArt, kindFor } from "./art";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function Avatar({ name, url, className = "", hint }: { name: string; url?: string | null; className?: string; text?: string; hint?: string }) {
  const [failed, setFailed] = useState(false);
  if (url && !failed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={`${name} - Sindly grocery delivery`} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
  }
  // No photo yet: a soft category-tinted illustration instead of initials.
  return <KindArt kind={kindFor(hint, name)} className={className} />;
}

/** Section title with Sindly's accent bar (matches the About / Help headers). */
export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight sm:text-2xl">
        <span className="h-6 w-1.5 rounded-full bg-brand" />
        {children}
      </h2>
      {aside}
    </div>
  );
}

export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}

export function EmptyState({ icon, title, text, children }: { icon?: React.ReactNode; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center">
      <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-skeleton text-muted">{icon}</div>
      <h2 className="text-lg font-bold">{title}</h2>
      {text && <p className="mt-1 text-sm text-ink-soft">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <p className="rounded-card bg-danger-soft p-4 text-sm font-semibold text-danger">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-4 min-h-11 rounded-2xl bg-brand px-6 font-bold text-white hover:bg-brand-dark">
          Try again
        </button>
      )}
    </div>
  );
}

export function Stepper({ qty, onInc, onDec, disabled }: { qty: number; onInc: () => void; onDec: () => void; disabled?: boolean }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-brand-soft p-1">
      <button aria-label="Decrease" disabled={disabled} onClick={onDec} className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-lg font-bold text-brand disabled:opacity-40">−</button>
      <span className="min-w-6 text-center text-sm font-bold">{qty}</span>
      <button aria-label="Increase" disabled={disabled} onClick={onInc} className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-lg font-bold text-white disabled:opacity-40">+</button>
    </div>
  );
}

// ---- toasts
type Toast = { id: number; text: string; kind: "ok" | "err" };
const ToastCtx = createContext<(text: string, kind?: "ok" | "err") => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setItems((l) => [...l, { id, text, kind }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`pointer-events-auto rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-raised ${t.kind === "ok" ? "bg-ink" : "bg-danger"}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
