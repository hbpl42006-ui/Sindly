import type { Metadata } from "next";
import { Page } from "@/components/Prose";
import { CITIES, SUPPORT_EMAIL } from "@/lib/config";

export const metadata: Metadata = { title: "Terms & Conditions", description: "The terms that apply when you use Sindly." };
export default function Terms() {
  return (
    <Page title="Terms & Conditions" updated="22 December 2026">
      <p>These Terms govern your use of sindly.store and the Sindly mobile app (the &quot;Service&quot;). By creating an account or placing an order you agree to them. If you do not agree, please do not use the Service.</p>
      <h2>1. About Sindly</h2>
      <p>Sindly is a hyperlocal delivery platform. It connects you with independent local stores in {CITIES} and arranges delivery of groceries and daily essentials. The products are sold by the listed store; Sindly provides the technology and delivery coordination.</p>
      <h2>2. Eligibility and your account</h2>
      <p>You must be at least 18 and able to enter into a binding contract. You sign in with a mobile number verified by OTP. You are responsible for activity on your account and for keeping your phone secure. Give us accurate information and do not share OTPs with anyone.</p>
      <h2>3. Service area</h2>
      <p>We deliver only to pincodes inside our active service zones. We check your pincode when you save an address; if it is not serviceable, you will not be able to order to it.</p>
      <h2>4. Products, prices and availability</h2>
      <p>Prices are in Indian Rupees and are set by the stores. Images are indicative. Stock is limited and shown as accurately as possible, but an item may become unavailable after you order; in that case we will tell you and refund any amount you have paid for it. We may change prices or products at any time, but an order is charged at the price shown when you placed it.</p>
      <h2>5. Placing an order</h2>
      <p>An order is an offer to buy. It is accepted when the store confirms it. Online-payment orders are confirmed only after the payment is successful. You can order from one store at a time. Delivery times (for example &quot;20–30 minutes&quot;) are estimates, not guarantees.</p>
      <h2>6. Payments</h2>
      <p>You can pay by <b>Cash on Delivery</b> or <b>online</b> (UPI, cards, net banking, wallets) through our payment partner Cashfree Payments. Online payments are processed on Cashfree&apos;s secure page and are subject to their and your bank&apos;s terms. If a payment is deducted but the order fails, the amount is refunded as described in our <a href="/refund">Refund &amp; Cancellation Policy</a>. For Cash on Delivery please keep the exact amount ready.</p>
      <h2>7. Coupons and referrals</h2>
      <p>Coupons and referral rewards have their own conditions (minimum order value, validity, usage limits) shown when you apply them. They have no cash value, cannot be combined unless stated, and may be withdrawn if misused.</p>
      <h2>8. Cancellations and refunds</h2>
      <p>See our <a href="/refund">Refund &amp; Cancellation Policy</a>.</p>
      <h2>9. Acceptable use</h2>
      <p>You agree not to misuse the Service: no fraudulent or false orders, abusing coupons or referrals, attempting to disrupt or gain unauthorised access to our systems, or harassing store or delivery staff. We may suspend or close accounts that do.</p>
      <h2>10. Liability</h2>
      <p>To the extent permitted by law, Sindly is not liable for indirect or consequential loss, or for delays or failures caused by events beyond our reasonable control. Our liability for any order is limited to the amount you paid for that order. Nothing here limits rights you have under applicable consumer-protection law.</p>
      <h2>11. Changes and termination</h2>
      <p>We may update these Terms; continued use after a change means you accept it. You may stop using the Service at any time.</p>
      <h2>12. Governing law</h2>
      <p>These Terms are governed by the laws of India. Courts in Lucknow, Uttar Pradesh will have jurisdiction, subject to any mandatory consumer rights.</p>
      <h2>13. Contact</h2>
      <p>Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or see our <a href="/contact">contact page</a>.</p>
    </Page>
  );
}
