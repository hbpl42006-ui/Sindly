import * as Location from "expo-location";
import { useEffect } from "react";
import { sendRiderLocation } from "../api/rider";

const PING_INTERVAL_MS = 45000;

/**
 * Periodically sends GPS pings to POST /api/v1/rider/location/ every 45s
 * while the rider is online and has an active delivery assignment.
 */
export function useLocationPing(enabled: boolean, assignmentId?: number) {
  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    const pingOnce = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted" || cancelled) return;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (cancelled) return;
        await sendRiderLocation(
          pos.coords.latitude,
          pos.coords.longitude,
          assignmentId
        );
      } catch {
        // Silent retry on next interval.
      }
    };

    pingOnce();
    const id = setInterval(pingOnce, PING_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [enabled, assignmentId]);
}
