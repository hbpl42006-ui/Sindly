export const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.sindly.store/api/v1/"
).replace(/\/?$/, "/");

/** wss://api.sindly.store (derived from the API URL) */
export const WS_BASE = API_BASE.replace(/\/api\/v1\/$/, "").replace(/^http/i, "ws");

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://sindly.store").replace(/\/$/, "");

export const SUPPORT_EMAIL = "support@sindly.store";
export const SUPPORT_PHONE: string = "6388735208";
export const CITIES = "Tamkuhi Raj and Kushinagar";

/** Store-owner portal (separate app). */
export const MERCHANT_PORTAL_URL = "https://merchant.sindly.store";
