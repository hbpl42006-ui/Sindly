/** Cashfree Web Checkout (JS SDK v3). Opens the hosted payment UI in a modal; no redirect away from the site. */
declare global {
  interface Window {
    Cashfree?: (cfg: { mode: "sandbox" | "production" }) => {
      checkout: (o: { paymentSessionId: string; redirectTarget?: "_modal" | "_self" | "_blank" }) => Promise<{
        error?: { message?: string };
        redirect?: boolean;
        paymentDetails?: unknown;
      } | void>;
    };
  }
}

const SDK_URL = "https://sdk.cashfree.com/js/v3/cashfree.js";
let loading: Promise<void> | null = null;

function loadSdk(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("browser only"));
  if (window.Cashfree) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SDK_URL;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error("Could not load the payment SDK. Check your connection and try again."));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** Resolves when the user closes / completes the modal. Final truth always comes from the backend (webhook / payment-status). */
export async function openCashfreeCheckout(paymentSessionId: string, environment: "SANDBOX" | "PRODUCTION") {
  await loadSdk();
  const cf = window.Cashfree!({ mode: environment === "PRODUCTION" ? "production" : "sandbox" });
  return cf.checkout({ paymentSessionId, redirectTarget: "_modal" });
}
