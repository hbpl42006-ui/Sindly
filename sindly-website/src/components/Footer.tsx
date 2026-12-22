import Link from "next/link";
import { CITIES, MERCHANT_PORTAL_URL, SUPPORT_EMAIL } from "@/lib/config";

export function Footer() {
  const col = "space-y-2 text-sm text-ink-soft";
  return (
    <footer className="mt-16 border-t border-line bg-white pb-24 md:pb-0">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xl font-extrabold">Sindly</p>
          <p className="mt-2 text-sm text-ink-soft">Hyperlocal delivery of groceries and daily essentials from stores near you, in {CITIES}.</p>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">Shop</p>
          <ul className={col}>
            <li><Link href="/" className="hover:text-brand">Home</Link></li>
            <li><Link href="/search" className="hover:text-brand">Search</Link></li>
            <li><Link href="/orders" className="hover:text-brand">My orders</Link></li>
            <li><Link href="/account" className="hover:text-brand">Account</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">Company</p>
          <ul className={col}>
            <li><Link href="/about" className="hover:text-brand">About Sindly</Link></li>
            <li><Link href="/help" className="hover:text-brand">Help &amp; Support</Link></li>
            <li><Link href="/contact" className="hover:text-brand">Contact us</Link></li>
            <li><a href={MERCHANT_PORTAL_URL} className="hover:text-brand">Merchant login</a></li>
          </ul>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">Legal</p>
          <ul className={col}>
            <li><Link href="/privacy" className="hover:text-brand">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-brand">Terms &amp; Conditions</Link></li>
            <li><Link href="/shipping" className="hover:text-brand">Shipping &amp; Delivery</Link></li>
            <li><Link href="/refund" className="hover:text-brand">Refund &amp; Cancellation</Link></li>
            <li><a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-brand">{SUPPORT_EMAIL}</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-muted">© {new Date().getFullYear()} Sindly. All rights reserved.</div>
    </footer>
  );
}
