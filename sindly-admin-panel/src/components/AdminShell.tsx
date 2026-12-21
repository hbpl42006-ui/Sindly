"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { clearAdminSession, getAdminToken, getStoredAdmin } from "@/lib/api";
import { AdminUser } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/merchants", label: "Merchants" },
  { href: "/riders", label: "Riders" },
  { href: "/orders", label: "Orders" },
  { href: "/categories", label: "Categories" },
  { href: "/analytics", label: "Analytics" },
  { href: "/coupons", label: "Coupons" },
  { href: "/announcements", label: "Announcements" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getAdminToken()) {
      router.replace("/login");
      return;
    }
    setAdmin(getStoredAdmin());
    setReady(true);
  }, [router]);

  const handleLogout = () => {
    clearAdminSession();
    router.replace("/login");
  };

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Loading admin panel...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-60 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-200">
          <div className="text-xl font-extrabold text-orange-600">Sindly</div>
          <div className="text-xs text-slate-500 mt-0.5">Admin / Ops Panel</div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block px-3 py-2 rounded-lg text-sm font-medium transition ${
                  active
                    ? "bg-orange-50 text-orange-700"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          {admin && (
            <div className="text-xs text-slate-500 mb-2 truncate">
              {admin.email}
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full px-3 py-2 text-sm font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition"
          >
            Log out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-8 max-w-6xl">{children}</main>
    </div>
  );
}
