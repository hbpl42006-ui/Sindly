import { useEffect } from "react";
import { setTrackedAssignment, startTracking, stopTracking } from "../tracking/locationTask";

/**
 * Live GPS sharing for the customer's tracking map.
 * `enabled` must be true ONLY while an order is out for delivery (assignment picked up).
 * Sends a fix every ~6s (and when moving 5 m); tracking stops as soon as `enabled` turns
 * false (delivered / no active delivery / offline / logout) to save battery.
 */
export function useLocationPing(enabled: boolean, assignmentId?: number) {
  useEffect(() => {
    setTrackedAssignment(assignmentId);
    if (enabled) {
      startTracking();
    } else {
      stopTracking();
    }
  }, [enabled, assignmentId]);

  useEffect(() => () => void stopTracking(), []);
}
