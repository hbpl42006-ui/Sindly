import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { Header, MobileNav } from "@/components/Header";
import { Providers } from "@/components/Providers";
import { SITE_URL } from "@/lib/config";

const description = "Sindly delivers groceries, snacks and daily essentials from local stores near you in 20–30 minutes.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Sindly — Groceries & essentials delivered fast", template: "%s | Sindly" },
  description,
  applicationName: "Sindly",
  icons: { icon: "/favicon.png" },
  verification: { google: "hcJK-3g9bIhtcd7AZlI3vhLBkH2VmGwcyzdHkFxvKh0" }, // Google Search Console
  openGraph: { type: "website", siteName: "Sindly", title: "Sindly — Groceries & essentials delivered fast", description, url: SITE_URL, images: ["/logo.png"] },
  twitter: { card: "summary", title: "Sindly", description },
};
export const viewport: Viewport = { themeColor: "#FF6A1A", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <Providers>
          <Header />
          <main className="mx-auto min-h-[60vh] max-w-7xl px-4 pb-24 pt-4 md:pb-8">{children}</main>
          <Footer />
          <MobileNav />
        </Providers>
      </body>
    </html>
  );
}
