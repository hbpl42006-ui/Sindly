import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sindly Admin Panel",
  description: "Platform-wide superadmin operations panel for Sindly.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
