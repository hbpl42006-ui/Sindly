import type { OrderStatus } from "./types";
export const inr = (v: string | number) => `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const initials = (name: string) => {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return (p.length === 1 ? p[0].slice(0, 2) : p[0][0] + p[1][0]).toUpperCase();
};
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const statusLabel = (s: string) =>
  s === "payment_pending" ? "Awaiting payment" : s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const STATUS_STYLE: Record<OrderStatus, string> = {
  payment_pending: "bg-warning-soft text-warning",
  placed: "bg-brand-soft text-brand-dark",
  confirmed: "bg-brand-soft text-brand-dark",
  preparing: "bg-brand-soft text-brand-dark",
  ready: "bg-brand-soft text-brand-dark",
  out_for_delivery: "bg-brand-soft text-brand-dark",
  delivered: "bg-success-soft text-success",
  cancelled: "bg-danger-soft text-danger",
};
