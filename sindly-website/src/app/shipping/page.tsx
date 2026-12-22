import type { Metadata } from "next";
import { Page } from "@/components/Prose";
import { BUSINESS } from "@/lib/content";

export const metadata: Metadata = { title: "Shipping & Delivery Policy", description: "Where Sindly delivers, delivery fees, timelines and what happens if a delivery cannot be completed." };
export default function Shipping() {
  return (
    <Page title="Shipping & Delivery Policy" updated="22 December 2026">
      <p>This policy explains how Sindly delivers your orders. Orders are packed and dispatched by the local store you order from.</p>
      <h2>1. Where we deliver</h2>
      <p>We currently deliver in <b>{BUSINESS.cities}</b>. When you add an address, we show only the stores that serve that area. We add new areas regularly.</p>
      <h2>2. Delivery fee and minimum order</h2>
      <p>Any delivery fee and minimum order value are shown in your cart and at checkout <b>before</b> you place the order. The total you see is the total you pay. Coupon discounts, where applicable, are shown at the same time.</p>
      <h2>3. Delivery time</h2>
      <p>Deliveries from nearby stores are usually quick, but delivery time depends on the store, the distance, the weather and traffic. Any time shown is an estimate, not a guarantee. You can follow your order&apos;s status live in the app and on the website.</p>
      <h2>4. Receiving your order</h2>
      <ul>
        <li>Please give a complete address, landmark and a phone number on which you can be reached.</li>
        <li>For Cash on Delivery orders, keep the exact amount ready where possible.</li>
        <li>If we cannot reach you or nobody is available to receive the order after repeated attempts, the order may be cancelled, and the cancellation terms in our <a href="/refund">Refund &amp; Cancellation Policy</a> apply.</li>
      </ul>
      <h2>5. Items unavailable or substituted</h2>
      <p>If an item is out of stock after you order, the store or our team will contact you. We will not substitute an item without your agreement, and you are never charged for items that are not delivered.</p>
      <h2>6. Damaged, wrong or missing items</h2>
      <p>Tell us within 24 hours of delivery and we will make it right — see the <a href="/refund">Refund &amp; Cancellation Policy</a>.</p>
      <h2>7. Contact</h2>
      <p>Delivery questions? Call <a href={`tel:${BUSINESS.phone}`}>{BUSINESS.phoneDisplay}</a>, WhatsApp <a href={`https://wa.me/${BUSINESS.whatsapp}`}>{BUSINESS.whatsappDisplay}</a> or email <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>.</p>
    </Page>
  );
}
