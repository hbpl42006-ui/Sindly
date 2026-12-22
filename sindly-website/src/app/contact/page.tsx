import type { Metadata } from "next";
import { Page } from "@/components/Prose";
import { CITIES, SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/config";
import { BUSINESS, URLS } from "@/lib/content";

export const metadata: Metadata = { title: "Contact us", description: "Get in touch with Sindly support for help with orders, payments and refunds." };
export default function Contact() {
  return (
    <Page title="Contact us">
      <p>Need help with an order, a payment or a refund? Reach out and we will get back to you within one working day.</p>
      <h2>Customer support</h2>
      <ul>
        <li>Email: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></li>
        {SUPPORT_PHONE && <li>Phone: <a href={`tel:${SUPPORT_PHONE.replace(/\s/g, "")}`}>{SUPPORT_PHONE}</a></li>}
        <li>WhatsApp: <a href={URLS.whatsapp()}>{BUSINESS.whatsappDisplay}</a></li>
        <li>Address: {BUSINESS.location}</li>
        <li>Service areas: {CITIES}</li>
      </ul>
      <h2>When you write to us</h2>
      <p>Please include your order number (shown on the order page and in My Orders) and the mobile number on your account, so we can look into it quickly. For refunds, see our <a href="/refund">Refund &amp; Cancellation Policy</a>.</p>
    </Page>
  );
}
