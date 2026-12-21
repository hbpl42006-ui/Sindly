"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { Skeleton } from "./ui";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [loading, user, path, router]);
  if (loading || !user) return <div className="mx-auto max-w-3xl space-y-3"><Skeleton className="h-20" /><Skeleton className="h-40" /></div>;
  return <>{children}</>;
}
