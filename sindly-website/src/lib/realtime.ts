import { WS_BASE } from "./config";
import { tokens } from "./api";

export type RealtimeMessage =
  | { type: "order_status_update"; order_id: number; order_number: string; status: string; payment_status: string; note: string; timestamp: string }
  | { type: "rider_location_update"; order_id: number; assignment_id: number | null; lat: number; lng: number; timestamp: string }
  | { type: string; [k: string]: unknown };

/** wss://api.sindly.store/ws/orders/{id}/?token=JWT with exponential-backoff reconnect. Returns unsubscribe. */
export function subscribeToOrder(orderId: number, onMessage: (m: RealtimeMessage) => void): () => void {
  let ws: WebSocket | null = null;
  let closed = false;
  let delay = 1000;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    const token = tokens.access();
    if (closed || !token) return;
    try {
      ws = new WebSocket(`${WS_BASE}/ws/orders/${orderId}/?token=${encodeURIComponent(token)}`);
      ws.onopen = () => (delay = 1000);
      ws.onmessage = (ev) => {
        try {
          onMessage(JSON.parse(String(ev.data)) as RealtimeMessage);
        } catch {
          /* ignore malformed */
        }
      };
      ws.onclose = () => {
        if (closed) return;
        timer = setTimeout(() => {
          delay = Math.min(delay * 2, 30000);
          connect();
        }, delay);
      };
      ws.onerror = () => ws?.close();
    } catch {
      /* retry on next tick */
    }
  };
  connect();
  return () => {
    closed = true;
    if (timer) clearTimeout(timer);
    ws?.close();
  };
}
