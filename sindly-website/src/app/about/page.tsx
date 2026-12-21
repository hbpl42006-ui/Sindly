import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/Prose";
import { CITIES } from "@/lib/config";

export const metadata: Metadata = { title: "About Sindly", description: "Sindly is a hyperlocal delivery platform for groceries and daily essentials from local stores." };
export default function About() {
  return (
    <Page title="About Sindly">
      <p>Sindly is a <b>hyperlocal delivery platform</b>. We connect you with trusted neighbourhood stores and bring groceries, snacks and daily essentials to your door — typically in 20–30 minutes.</p>
      <p>We are operational in <b>{CITIES}</b>, and are growing city by city. Every order is fulfilled by a store near you, which means fresher products, quicker delivery and support for local businesses.</p>
      <h2>What you can do on Sindly</h2>
      <ul>
        <li>Browse nearby stores and categories, or search for exactly what you need.</li>
        <li>Pay by Cash on Delivery or online (UPI, cards, net banking, wallets).</li>
        <li>Track your order live — from the store, to the rider, to your door.</li>
        <li>Save addresses, use coupons and earn rewards when you refer friends.</li>
      </ul>
      <p>Questions or feedback? We would love to hear from you — visit our <Link href="/contact">contact page</Link>.</p>
    </Page>
  );
}
