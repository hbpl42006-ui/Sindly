"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getAdminToken } from "@/lib/api";

export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    router.replace(getAdminToken() ? "/dashboard" : "/login");
  }, [router]);
  return <div className="min-h-screen flex items-center justify-center text-slate-500">Redirecting...</div>;
}
