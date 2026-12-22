import Image from "next/image";
import Link from "next/link";
import { FileText, Lock, Mail, MapPin, MessageCircle, Phone, ShoppingBag, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { CITIES, MERCHANT_PORTAL_URL, SUPPORT_EMAIL } from "@/lib/config";
import { BUSINESS, URLS } from "@/lib/content";

const TRUST = [
  { icon: Lock, label: "Secure payments" },
  { icon: MapPin, label: CITIES.replace(" and ", " & ") },
  { icon: Zap, label: "20–30 min delivery" },
  { icon: MessageCircle, label: "Chat & call support" },
];

const link = "group inline-flex items-center gap-2 py-1 text-[#D8D0C8] transition-all duration-150 hover:translate-x-1 hover:text-brand-light focus-visible:text-brand-light";

function Col({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
        <span className="h-1.5 w-1.5 rounded-full bg-brand" />
        {title}
        <span className="h-px flex-1 bg-gradient-to-r from-brand/60 to-transparent" />
      </p>
      <ul className="space-y-1 text-sm">{children}</ul>
    </div>
  );
}

function Social({ href, label, children, external }: { href: string; label: string; children: ReactNode; external?: boolean }) {
  return (
    <a
      href={href}
      aria-label={label}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-all duration-200 hover:scale-110 hover:bg-brand hover:shadow-[0_6px_18px_rgba(255,106,26,.45)]"
    >
      {children}
    </a>
  );
}

export function Footer() {
  return (
    <footer className="relative mt-20 bg-[#1F1814] pb-24 text-[#D8D0C8] md:pb-0">
      {/* gradient divider between page and footer */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand to-transparent" />

      {/* Trust strip */}
      <div className="border-b border-white/10">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 py-6 md:grid-cols-4">
          {TRUST.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-3 rounded-2xl bg-white/[0.05] px-4 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand-light"><Icon size={18} /></span>
              <span className="text-sm font-semibold text-white">{label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1.1fr]">
        {/* Brand */}
        <div className="text-center sm:col-span-2 sm:text-left lg:col-span-1">
          <Link href="/" className="inline-flex items-center gap-3" aria-label="Sindly home">
            <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg">
              <Image src="/logo.png" alt="" width={46} height={46} />
            </span>
            <span className="text-3xl font-black tracking-tight text-white">Sindly</span>
          </Link>
          <p className="mx-auto mt-4 max-w-xs text-sm leading-relaxed sm:mx-0">
            Fresh groceries &amp; daily essentials, delivered fast — from stores near you in {CITIES}.
          </p>
          <a
            href={URLS.whatsapp("Hi Sindly, I have a question.")}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-bold text-[#0B2E19] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(37,211,102,.35)]"
          >
            <MessageCircle size={18} /> Questions? WhatsApp us
          </a>
        </div>

        <Col title="Shop">
          <li><Link href="/" className={link}>Home</Link></li>
          <li><Link href="/search" className={link}>Search</Link></li>
          <li><Link href="/orders" className={link}>My orders</Link></li>
          <li><Link href="/account" className={link}>Account</Link></li>
        </Col>

        <Col title="Company">
          <li><Link href="/about" className={link}>About Sindly</Link></li>
          <li><Link href="/help" className={link}>Help &amp; Support</Link></li>
          <li><Link href="/contact" className={link}>Contact us</Link></li>
          <li><a href={MERCHANT_PORTAL_URL} className={link}>Merchant login</a></li>
        </Col>

        <Col title="Legal">
          {[
            ["/privacy", "Privacy Policy"],
            ["/terms", "Terms & Conditions"],
            ["/shipping", "Shipping & Delivery"],
            ["/areas-we-serve", "Areas We Serve"],
            ["/refund", "Refund & Cancellation"],
          ].map(([href, label]) => (
            <li key={href}><Link href={href} className={link}><FileText size={14} className="shrink-0 text-brand-light/80" />{label}</Link></li>
          ))}
        </Col>

        <Col title="Connect">
          <li className="pb-3">
            <div className="flex gap-3">
              <Social href={URLS.whatsapp()} label="WhatsApp" external><MessageCircle size={20} /></Social>
              <Social href={URLS.mail()} label="Email"><Mail size={20} /></Social>
              <Social href={URLS.call} label="Call us"><Phone size={20} /></Social>
            </div>
          </li>
          <li><a href={URLS.call} className={link}>{BUSINESS.phoneDisplay}</a></li>
          <li><a href={`mailto:${SUPPORT_EMAIL}`} className={link}>{SUPPORT_EMAIL}</a></li>
        </Col>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-[#BDB4AB] sm:flex-row">
          <p>© {new Date().getFullYear()} Sindly. All rights reserved.</p>
          <ul className="flex flex-wrap items-center justify-center gap-2" aria-label="Payment options">
            {["UPI", "Cards", "Net banking", "Cash on Delivery"].map((m) => (
              <li key={m} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#E6DFD8]">
                {m === "Cash on Delivery" ? <ShoppingBag size={12} /> : <Lock size={12} />} {m}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
