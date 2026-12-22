import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { sendRiderLocation } from "../api/rider";

export const TRACKING_TASK = "sindly-rider-live-tracking";

// Which delivery the pings belong to (the backend also accepts pings without it
// and then picks the rider's single active delivery).
let trackedAssignmentId: number | undefined;
export const setTrackedAssignment = (id?: number) => {
  trackedAssignmentId = id;
};

let lastSentAt = 0;

// Must be defined at module scope so it is registered before the app renders.
TaskManager.defineTask(TRACKING_TASK, async ({ data, error }) => {
  if (error) return;
  const locations = (data as { locations?: Location.LocationObject[] } | undefined)?.locations;
  const last = locations?.[locations.length - 1];
  if (!last) return;
  // The server allows 1 ping / 3s; stay comfortably below that and save battery/data.
  if (Date.now() - lastSentAt < 4000) return;
  lastSentAt = Date.now();
  try {
    await sendRiderLocation(last.coords.latitude, last.coords.longitude, trackedAssignmentId);
  } catch {
    // transient network error: the next fix will be sent
  }
});

let fallbackWatch: Location.LocationSubscription | null = null;

/** Start live tracking (foreground service on Android so it keeps running with the screen off). */
export async function startTracking(): Promise<boolean> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== "granted") return false;

  try {
    if (await Location.hasStartedLocationUpdatesAsync(TRACKING_TASK)) return true;
    await Location.startLocationUpdatesAsync(TRACKING_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 6000, // every ~6 seconds
      distanceInterval: 5, // or every 5 m of movement
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "Sindly delivery in progress",
        notificationBody: "Sharing your live location with the customer.",
        notificationColor: "#FF6A1A",
      },
    });
    return true;
  } catch {
    // Fallback: foreground-only watcher (works while the app is open).
    if (!fallbackWatch) {
      fallbackWatch = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 6000, distanceInterval: 5 },
        (loc) => {
          if (Date.now() - lastSentAt < 4000) return;
          lastSentAt = Date.now();
          sendRiderLocation(loc.coords.latitude, loc.coords.longitude, trackedAssignmentId).catch(() => {});
        }
      );
    }
    return true;
  }
}

/** Stop tracking as soon as the delivery is finished (battery saving). */
export async function stopTracking() {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TRACKING_TASK)) {
      await Location.stopLocationUpdatesAsync(TRACKING_TASK);
    }
  } catch {
    /* already stopped */
  }
  fallbackWatch?.remove();
  fallbackWatch = null;
}
