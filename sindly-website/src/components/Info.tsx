import { ReactNode } from "react";

/** Sindly section header: pill with a filled brand dot (our signature bullet). */
export function PillHeader({ children }: { children: ReactNode }) {
  return (
    <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-soft px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-dark">
      <span className="h-2 w-2 rounded-full bg-brand" />
      {children}
    </span>
  );
}

export function ContactTile({ href, label, sub, tint, icon, external }: { href: string; label: string; sub: string; tint: string; icon: string; external?: boolean }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="group flex flex-col rounded-3xl border-2 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-raised"
      style={{ borderColor: tint }}
    >
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl text-xl" style={{ background: tint }}>{icon}</span>
      <span className="font-bold">{label}</span>
      <span className="text-sm text-ink-soft">{sub}</span>
    </a>
  );
}
