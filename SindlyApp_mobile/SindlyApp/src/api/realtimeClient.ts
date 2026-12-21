import { getAccessToken } from "./authStorage";
import { API_BASE_URL } from "./client";

export type RealtimeMessage =
  | {
      type: "order_status_update";
      order_id: number;
      order_number: string;
      status: string;
      payment_status: string;
      note: string;
      timestamp: string;
    }
  | {
      type: "rider_location_update";
      order_id: number;
      assignment_id: number | null;
      lat: number;
      lng: number;
      timestamp: string;
    }
  | {
      type: "rider_assignment_update";
      assignment_id: number;
      order_id: number;
      order_number: string;
      status: string;
      timestamp: string;
    };

function deriveWsBaseUrl(): string {
  // Convert http(s)://host:port/api/v1/ -> ws(s)://host:port
  const stripped = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  return stripped.replace(/^http/i, "ws");
}

/**
 * Connects to ws/orders/{orderId}/ with JWT auth and auto-reconnects
 * using exponential backoff if the connection drops.
 */
export function subscribeToOrder(
  orderId: number,
  onMessage: (msg: RealtimeMessage) => void
): () => void {
  let ws: WebSocket | null = null;
  let closedByCaller = false;
  let retryDelayMs = 1000;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = async () => {
    if (closedByCaller) return;
    const token = await getAccessToken();
    if (!token || closedByCaller) return;

    const url = `${deriveWsBaseUrl()}/ws/orders/${orderId}/?token=${encodeURIComponent(
      token
    )}`;
    try {
      ws = new WebSocket(url);
      ws.onopen = () => {
        retryDelayMs = 1000;
      };
      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as RealtimeMessage;
          onMessage(parsed);
        } catch {
          // ignore malformed messages
        }
      };
      ws.onclose = () => {
        if (closedByCaller) return;
        retryTimer = setTimeout(() => {
          retryDelayMs = Math.min(retryDelayMs * 2, 30000);
          connect();
        }, retryDelayMs);
      };
      ws.onerror = () => {
        ws?.close();
      };
    } catch {
      // retry on next backoff tick
    }
  };

  connect();

  return () => {
    closedByCaller = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (ws) {
      ws.close();
      ws = null;
    }
  };
}
