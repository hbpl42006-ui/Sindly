export const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.sindly.store/api/v1/"
).replace(/\/?$/, "/");

/** wss://api.sindly.store (derived from the API URL) */
export const WS_BASE = API_BASE.replace(/\/api\/v1\/$/, "").replace(/^http/i, "ws");

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://sindly.store").replace(/\/$/, "");

export const SUPPORT_EMAIL = "support@sindly.store";
export const SUPPORT_PHONE: string = ""; // fill in to show a phone number on the contact page
export const CITIES = "Lucknow and Gorakhpur";

/** Store-owner portal (separate app). */
export const MERCHANT_PORTAL_URL = "https://merchant.sindly.store";
