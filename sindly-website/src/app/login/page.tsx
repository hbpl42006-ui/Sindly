import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Login", robots: { index: false } };
export default function Page() {
  return <Suspense fallback={null}><LoginForm /></Suspense>;
}
