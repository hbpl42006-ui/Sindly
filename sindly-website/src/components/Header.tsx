"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ChevronDown, Home, MapPin, Search, ShoppingCart, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { fetchAddresses, setDefaultAddress } from "@/lib/api";
import type { CustomerAddress } from "@/lib/types";

function AddressSelector() {
  const { user } = useAuth();
  const [list, setList] = useState<CustomerAddress[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return setList([]);
    fetchAddresses().then(setList).catch(() => setList([]));
  }, [user]);
  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const current = list.find((a) => a.is_default) ?? list[0];
  const label = !user ? "Login to set address" : current ? `${current.label.toUpperCase()} · ${current.address_line}` : "Add delivery address";

  return (
    <div ref={box} className="relative min-w-0">
      <button onClick={() => setOpen((o) => !o)} className="flex min-h-11 max-w-[14rem] items-center gap-2 text-left md:max-w-xs">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand"><MapPin size={18} /></span>
        <span className="min-w-0">
          <span className="block text-[11px] leading-3 text-ink-soft">Delivering to</span>
          <span className="flex items-center gap-0.5 text-sm font-bold"><span className="truncate">{label}</span><ChevronDown size={15} className="shrink-0" /></span>
        </span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white p-2 shadow-raised">
          {!user ? (
            <Link href="/login?next=/" onClick={() => setOpen(false)} className="block rounded-xl p-3 text-sm font-semibold text-brand hover:bg-brand-soft">Login to choose a delivery address</Link>
          ) : (
            <>
              {list.map((a) => (
                <button
                  key={a.id}
                  onClick={async () => {
                    await setDefaultAddress(a.id).catch(() => {});
                    setList(await fetchAddresses().catch(() => list));
                    setOpen(false);
                  }}
                  className={`block w-full rounded-xl p-3 text-left text-sm hover:bg-brand-soft ${a.id === current?.id ? "bg-brand-soft" : ""}`}
                >
                  <span className="font-bold">{a.label.toUpperCase()}{a.is_default ? " · Default" : ""}</span>
                  <span className="block truncate text-xs text-ink-soft">{a.address_line}, {a.city} - {a.pincode}</span>
                </button>
              ))}
              <Link href="/account/addresses" onClick={() => setOpen(false)} className="block rounded-xl p-3 text-sm font-semibold text-brand hover:bg-brand-soft">
                + Add / manage addresses
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SearchBox({ className = "" }: { className?: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  return (
    <form
      className={`flex h-11 items-center gap-2 rounded-full bg-[#f4f1ee] px-4 ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : "/search");
      }}
      role="search"
    >
      <Search size={18} className="text-muted" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for groceries, snacks..." className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" aria-label="Search" />
    </form>
  );
}

export function Header() {
  const { user, loading } = useAuth();
  const { count } = useCart();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 md:gap-6">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Sindly home">
          <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-brand-soft">
            <Image src="/logo.png" alt="" width={34} height={34} priority />
          </span>
          <span className="hidden text-xl font-extrabold tracking-tight sm:block">Sindly</span>
        </Link>
        <AddressSelector />
        <div className="hidden flex-1 md:block">
          <Suspense fallback={<div className="h-11" />}><SearchBox className="mx-auto max-w-xl" /></Suspense>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/cart" aria-label="Cart" className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-card">
            <ShoppingCart size={20} />
            {count > 0 && <span key={count} className="bump absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">{count}</span>}
          </Link>
          {!loading && (user ? (
            <Link href="/account" className="flex h-11 items-center gap-2 rounded-full bg-white px-3 text-sm font-semibold shadow-card">
              <User size={18} /><span className="hidden sm:inline">{user.first_name || "Account"}</span>
            </Link>
          ) : (
            <Link href="/login" className="flex h-11 items-center rounded-full bg-brand px-5 text-sm font-bold text-white hover:bg-brand-dark">Login</Link>
          ))}
        </div>
      </div>
      <div className="px-4 pb-2 md:hidden">
        <Suspense fallback={<div className="h-11" />}><SearchBox /></Suspense>
      </div>
    </header>
  );
}

export function MobileNav() {
  const path = usePathname();
  const { count } = useCart();
  const items = [
    { href: "/", label: "Home", icon: Home },
    { href: "/search", label: "Search", icon: Search },
    { href: "/cart", label: "Cart", icon: ShoppingCart, badge: count },
    { href: "/account", label: "Account", icon: User },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex bg-white pb-[env(safe-area-inset-bottom)] shadow-float md:hidden" aria-label="Primary">
      {items.map(({ href, label, icon: Icon, badge }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? "text-brand" : "text-muted"}`}>
            <Icon size={21} strokeWidth={active ? 2.5 : 2} />
            {label}
            {!!badge && <span key={badge} className="bump absolute right-[28%] top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
