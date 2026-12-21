import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sindly Merchant Portal",
  description: "Manage store orders, products, and inventory on Sindly.",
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
