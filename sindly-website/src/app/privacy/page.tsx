import type { Metadata } from "next";
import { Page } from "@/components/Prose";
import { SUPPORT_EMAIL } from "@/lib/config";

export const metadata: Metadata = { title: "Privacy Policy", description: "How Sindly collects, uses and protects your personal information." };
export default function Privacy() {
  return (
    <Page title="Privacy Policy" updated="22 December 2026">
      <p>This Privacy Policy explains how Sindly (&quot;Sindly&quot;, &quot;we&quot;, &quot;us&quot;) collects, uses, shares and protects your personal information when you use sindly.store and the Sindly mobile app (together, the &quot;Service&quot;). By using the Service you agree to this policy.</p>
      <h2>1. Information we collect</h2>
      <ul>
        <li><b>Account information:</b> your mobile number (used for OTP login), and optionally your name and email address.</li>
        <li><b>Delivery information:</b> the delivery addresses, landmarks and pincodes you save, and, where you provide it, location coordinates, so that we can check that we deliver to you and bring your order to the right place.</li>
        <li><b>Order information:</b> the items you order, the store, order value, coupons used, delivery notes and the status history of each order.</li>
        <li><b>Payment information:</b> for online payments we receive a payment reference, status and amount from our payment gateway, Cashfree Payments. <b>We do not see or store your card number, CVV, UPI PIN or net-banking credentials</b>; these are entered on the gateway&apos;s secure page and processed by Cashfree and your bank. For Cash on Delivery we only record that the order is payable on delivery.</li>
        <li><b>Usage data:</b> searches you make, items in your cart, device and browser type, IP address and basic logs needed to run and secure the Service.</li>
      </ul>
      <h2>2. How we use your information</h2>
      <ul>
        <li>To create your account, verify your number with a one-time password and keep you signed in.</li>
        <li>To process, deliver and track your orders and to show real-time order updates.</li>
        <li>To take payments, issue refunds and prevent fraud or misuse.</li>
        <li>To provide customer support and send service messages (such as order status and OTP SMS).</li>
        <li>To run offers such as coupons and referrals, and to improve search, recommendations and the Service.</li>
        <li>To comply with legal obligations.</li>
      </ul>
      <h2>3. Who we share it with</h2>
      <p>We do not sell your personal information. We share only what is needed with: the <b>store</b> that fulfils your order (your name, delivery address, phone number and order contents); the <b>delivery partner</b> who delivers it; our <b>payment gateway</b> (Cashfree Payments); <b>SMS and infrastructure providers</b> who help us operate the Service; and authorities where required by law.</p>
      <h2>4. Cookies and local storage</h2>
      <p>The website stores a login token and an anonymous cart identifier in your browser&apos;s local storage so that you stay signed in and your cart is kept. We do not use third-party advertising cookies.</p>
      <h2>5. Data retention</h2>
      <p>We keep your account and order records for as long as your account is active and as needed for legal, tax, accounting and dispute purposes. You can ask us to delete your account (see below); some records may be retained where the law requires.</p>
      <h2>6. Security</h2>
      <p>All traffic between your device and Sindly is encrypted using HTTPS. Access tokens are time-limited, OTPs expire quickly and are rate-limited, and access to our systems is restricted. No method of transmission or storage is completely secure, so we cannot guarantee absolute security.</p>
      <h2>7. Your choices and rights</h2>
      <p>You can view and edit your profile and addresses in your account, delete saved addresses, and log out at any time. You may request access to, correction of, or deletion of your personal data by writing to us at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
      <h2>8. Children</h2>
      <p>The Service is not intended for children under 18 and we do not knowingly collect their information.</p>
      <h2>9. Changes to this policy</h2>
      <p>We may update this policy from time to time. The latest version will always be available on this page, with the date above updated.</p>
      <h2>10. Contact</h2>
      <p>Questions about this policy? Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or visit our <a href="/contact">contact page</a>.</p>
    </Page>
  );
}
