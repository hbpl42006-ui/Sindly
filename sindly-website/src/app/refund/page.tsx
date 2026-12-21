import type { Metadata } from "next";
import { Page } from "@/components/Prose";
import { SUPPORT_EMAIL } from "@/lib/config";

export const metadata: Metadata = { title: "Refund & Cancellation Policy", description: "How cancellations and refunds work for Cash on Delivery and online-payment orders on Sindly." };
export default function Refund() {
  return (
    <Page title="Refund & Cancellation Policy" updated="22 December 2026">
      <p>We want you to be happy with every order. This policy explains when you can cancel, and how refunds work for <b>Cash on Delivery (COD)</b> and <b>online-payment</b> orders.</p>
      <h2>1. Cancelling an order</h2>
      <ul>
        <li><b>Before the store starts preparing</b> (status &quot;Placed&quot; or &quot;Confirmed&quot;): contact us as soon as possible and we will cancel it free of charge.</li>
        <li><b>After preparation has started or the order is out for delivery:</b> the store has already packed your items, so we may not be able to cancel. Contact support and we will do our best.</li>
        <li>A payment that is not completed (failed, abandoned or closed) automatically cancels the order, releases the reserved items and restores your cart so you can try again. No money is taken for such an order.</li>
        <li>We or the store may cancel an order if an item is out of stock, the store is closed or the address cannot be served. You will be notified, and any amount paid will be refunded.</li>
      </ul>
      <h2>2. Cash on Delivery orders</h2>
      <p>You pay nothing in advance, so there is nothing to refund if an order is cancelled before delivery. If a delivered order has a problem (see section 4), we will arrange a replacement, a store credit or a refund to your bank account or UPI ID, which we will confirm with you.</p>
      <h2>3. Online-payment orders</h2>
      <ul>
        <li><b>Cancelled or undeliverable orders:</b> the full amount paid is refunded to the <b>original payment method</b>.</li>
        <li><b>Payment deducted but order not confirmed:</b> if your account was debited but the payment did not complete on our side, the amount is refunded automatically, normally within <b>5–7 working days</b> of the transaction. Please contact us if you have not received it after 7 working days.</li>
        <li><b>Timeline:</b> once we initiate a refund, it usually reaches you in <b>5–7 working days</b> depending on your bank, card network or UPI app. Wallet refunds are often faster.</li>
        <li>Delivery fees and coupon discounts are refunded in proportion to the amount actually paid.</li>
      </ul>
      <h2>4. Damaged, wrong, missing or poor-quality items</h2>
      <p>If an item arrives damaged, spoiled, incorrect or missing, tell us <b>within 24 hours of delivery</b> with your order number (and a photo where possible). After verification we will replace the item or refund its value as described above. Perishable items cannot be returned once delivered, but are covered by this section if they are not fresh on arrival.</p>
      <h2>5. Non-refundable cases</h2>
      <ul>
        <li>Change of mind after delivery for opened, used or perishable items.</li>
        <li>Orders refused at the door without a valid reason, or where nobody was available to receive the delivery after repeated attempts.</li>
        <li>Incorrect address or phone number given by you.</li>
      </ul>
      <h2>6. How to request a cancellation or refund</h2>
      <p>Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your order number, or use our <a href="/contact">contact page</a>. We respond within one working day and keep you updated until the issue is resolved.</p>
    </Page>
  );
}
