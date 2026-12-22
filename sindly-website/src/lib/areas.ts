/** Hyperlocal landing-page content. Every area has its own hand-written copy (no templated duplicates).
 *  `landmark` is only filled where it is a well-known fact; add real local landmarks/bazars as you confirm them. */
export interface Area {
  slug: string; name: string; headline: string; intro: string; local: string; points: string[]; landmark?: string;
}
export const AREA_PATH = (slug: string) => `/grocery-delivery-${slug}`;

export const AREAS: Area[] = [
  {
    slug: "tamkuhi-raj", name: "Tamkuhi Raj",
    headline: "Ghar baithe order karein — Tamkuhi Raj ki apni delivery service",
    intro: "Tamkuhi Raj is where Sindly started, so this is the town we know best. Order groceries, dairy, snacks and daily essentials from stores around you and get them at your door, typically in 20–30 minutes.",
    local: "Because Tamkuhi Raj is our home base, we work directly with shopkeepers here. You are buying from the same dukaans you already trust — just without the walk or the wait.",
    points: ["Home-base service area with the most partner stores", "Cash on Delivery always available", "Call or WhatsApp a real person from the Sindly team"],
  },
  {
    slug: "kasia", name: "Kasia",
    headline: "Kasia mein fast grocery & daily essentials delivery",
    intro: "Living in or visiting Kasia near Kushinagar? Sindly brings milk, vegetables, kirana staples and snacks from local stores to wherever you are staying, usually within 20–30 minutes.",
    local: "Kasia sees pilgrims and visitors along with its residents, and a quick delivery helps both: stock the kitchen at home or get essentials to your stay without hunting for an open shop.",
    points: ["Handy for families, guest houses and visitors alike", "Pay online by UPI/card or choose Cash on Delivery", "Live order status in the Sindly app"],
    landmark: "Kushinagar district, home to well-known Buddhist pilgrimage sites",
  },
  {
    slug: "fazilnagar", name: "Fazilnagar",
    headline: "Fazilnagar ke liye doorstep delivery — kirana se snacks tak",
    intro: "Fazilnagar can now order from nearby stores on Sindly. Atta, dal, oil, fresh sabzi, bakery items and household needs are delivered fast, with no minimum fuss and clear prices.",
    local: "Skip the market trip on busy days. Add everything to one basket, pick a time that suits you, and our local store partners pack it fresh.",
    points: ["One basket from your local store, packed fresh", "Delivery fee and discounts shown before you pay", "Easy refunds if something is wrong"],
  },
  {
    slug: "tamkuhi-road", name: "Tamkuhi Road",
    headline: "Tamkuhi Road par grocery delivery — travel ke beech bhi ghar ka saaman",
    intro: "Sindly delivers to Tamkuhi Road, bringing groceries, snacks, drinks and daily essentials from nearby stores in about 20–30 minutes. Order from your phone and track it on the way.",
    local: "Tamkuhi Road is a busy stretch where people are often on the move. Order ahead from the app and let the delivery reach you instead of making an extra stop.",
    points: ["Quick snacks, beverages and ready-to-eat items", "Order from your phone, track it live", "Pay online or in cash at the door"],
  },
  {
    slug: "samahur-bazar", name: "Samahur Bazar",
    headline: "Samahur Bazar se seedha aapke ghar — Sindly delivery",
    intro: "Samahur Bazar shoppers can get bazar-fresh vegetables, fruits, dairy and kirana items delivered by Sindly. Same local shops, now just a tap away, delivered in around 20–30 minutes.",
    local: "A bazar is at its best when the produce is fresh. Our partner stores pack to order, so what reaches you is picked the same day, not stored for days.",
    points: ["Fresh sabzi, fruit and dairy from local sellers", "Helps small bazar shopkeepers reach more customers", "Prices shown upfront — no hidden charges"],
  },
  {
    slug: "patherwa", name: "Patherwa",
    headline: "Patherwa mein ghar tak delivery — roz ki zaroorat ka saaman",
    intro: "Patherwa can order everyday essentials on Sindly: staples, spices, snacks, personal care and household items, delivered from local stores usually within 20–30 minutes.",
    local: "In a smaller town every order matters to the shopkeeper. When you order through Sindly, the sale goes to a real store near you — and you save the trip.",
    points: ["Staples, spices and household needs in one order", "Supports neighbourhood stores near Patherwa", "Help is one WhatsApp message away"],
  },
];
export const AREA_NAMES = AREAS.map((a) => a.name);
