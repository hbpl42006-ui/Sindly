/** Single source of truth for Sindly's public business details and info-page copy. */
export const BUSINESS = {
  name: "Sindly",
  tagline: "Doori kam. Bharosa zyada.",
  email: "support@sindly.store",
  website: "www.sindly.store",
  websiteUrl: "https://www.sindly.store",
  phone: "6388735208",
  phoneDisplay: "63887 35208",
  whatsapp: "918874015355", // wa.me format (country code + number)
  whatsappDisplay: "88740 15355",
  location: "Tamkuhi Raj, Uttar Pradesh, India",
  cities: "Tamkuhi Raj and Kushinagar",
};

export const URLS = {
  call: `tel:${BUSINESS.phone}`,
  mail: (subject = "") => `mailto:${BUSINESS.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`,
  whatsapp: (text = "Hi Sindly, I need help.") =>
    `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}`,
  privacy: "https://sindly.store/privacy",
  terms: "https://sindly.store/terms",
  shipping: "https://sindly.store/shipping",
  refund: "https://sindly.store/refund",
};

export const MISSION =
  "Every neighbourhood already has shopkeepers who know their customers by name. Sindly puts those shops on your phone, so a trusted store a few streets away can reach your doorstep — and a small dukaan can compete with a big app.";

export const CATEGORY_GROUPS: { title: string; items: string[] }[] = [
  { title: "Fresh & daily", items: ["Fruits & Vegetables", "Dairy & Eggs", "Grocery & Staples", "Spices & Masala", "Oil & Ghee", "Meat & Fish"] },
  { title: "Ready to eat", items: ["Biryani & Rice", "Fast Food", "Samosa & Chaat", "Sweets & Mithai", "Bakery & Cakes", "Snacks", "Beverages", "Ice Cream & Desserts"] },
  { title: "Home & care", items: ["Personal Care", "Household & Cleaning", "Baby Care", "Pharmacy & Wellness", "Pet Supplies", "Stationery"] },
];

export const HOW_IT_WORKS = [
  { title: "Pick your address", text: "Add where you want your order delivered. We show stores that serve your area." },
  { title: "Fill your basket", text: "Browse stores or search for what you need, then add items — even before you log in." },
  { title: "Pay your way", text: "Cash on Delivery or pay online with UPI, cards and net banking. Apply a coupon if you have one." },
  { title: "Watch it arrive", text: "Follow the order from the store to your door, live in the app." },
];

export const WHY_SINDLY = [
  { title: "Your own neighbourhood stores", text: "Orders are packed by a store near you, not a faraway warehouse — so less distance and fresher items.", big: true },
  { title: "Honest prices", text: "The price you see is the price you pay. Delivery fee and discounts show before you confirm." },
  { title: "Pay on your terms", text: "Cash on Delivery stays available. No pressure to pay online." },
  { title: "Real people on support", text: "Call or WhatsApp us — a real person from the Sindly team replies." },
];

export const FAQS: { q: string; a: string }[] = [
  { q: "How do I log in or create an account?", a: "Enter your email address in the Login screen and we send a 6-digit code (OTP) to it. Enter the code and you are in — new here? Your account is created automatically. Check your spam folder if the email does not show up within a minute." },
  { q: "Where does Sindly deliver?", a: "We currently deliver in Tamkuhi Raj and Kushinagar. When you add an address, we show only the stores that serve that area. More areas are added regularly." },
  { q: "Which payment methods can I use?", a: "You can pay with Cash on Delivery, or pay online using UPI, debit/credit cards and net banking through our secure payment partner Cashfree. You choose at checkout." },
  { q: "My online payment failed but money was deducted. What now?", a: "A failed or abandoned payment cancels the order and no order is placed. If your account was debited, the amount is refunded automatically to the same payment method, usually within 5–7 working days. Still not received? WhatsApp us with your order number." },
  { q: "Can I cancel my order?", a: "Yes, if the store has not started preparing it. Contact us as early as possible from Help & Support with your order number. Once the order is being prepared or is out for delivery, we may not be able to cancel it." },
  { q: "How do refunds work?", a: "Cancelled online-payment orders are refunded in full to the original payment method in about 5–7 working days. For Cash on Delivery you pay nothing in advance. If an item arrives damaged or wrong, tell us within 24 hours of delivery and we will replace or refund it." },
  { q: "How do coupons and referrals work?", a: "Enter a coupon code at checkout to see your discount before you pay. Share your referral code from the Account tab — when a friend places their first order, you both get a reward. Offers can change, so check the app for the latest." },
  { q: "Can I order before logging in?", a: "You can browse and add items to your cart as a guest. You will be asked to log in when you place the order, and your cart is kept safe." },
];
