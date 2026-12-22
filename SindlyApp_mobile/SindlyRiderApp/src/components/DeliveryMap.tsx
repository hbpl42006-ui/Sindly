import { Ionicons } from "@expo/vector-icons";
import { Camera, CameraRef, LngLatBounds, Map, Marker } from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../theme/colors";

export type Point = { lat: number; lng: number };

// OpenFreeMap: free OpenStreetMap vector tiles (no API key / account).
const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

export const toPoint = (lat: string | number | null, lng: string | number | null): Point | null => {
  if (lat == null || lng == null) return null;
  const a = Number(lat), b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && (a !== 0 || b !== 0) ? { lat: a, lng: b } : null;
};

function Pin({ icon, bg, size = 38 }: { icon: keyof typeof Ionicons.glyphMap; bg: string; size?: number }) {
  return (
    <View style={[s.pin, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Ionicons name={icon} size={size * 0.5} color="#fff" />
    </View>
  );
}

/** Rider's own live position (foreground only, while the map is on screen). */
function useMyPosition(): Point | null {
  const [pos, setPos] = useState<Point | null>(null);
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== "granted" || cancelled) return;
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 10 },
          (l) => setPos({ lat: l.coords.latitude, lng: l.coords.longitude })
        );
      } catch {
        /* location unavailable: map still shows store + customer */
      }
    })();
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, []);
  return pos;
}

/** Map for one delivery: store (pickup), customer (drop-off) and the rider's own position. */
export function DeliveryMap({ store, customer, height = 220 }: { store: Point | null; customer: Point | null; height?: number }) {
  const me = useMyPosition();
  const camera = useRef<CameraRef>(null);
  const fitted = useRef(false);
  const points = [store, customer, me].filter(Boolean) as Point[];

  useEffect(() => {
    if (!points.length || fitted.current) return;
    fitted.current = true;
    const t = setTimeout(() => {
      if (points.length === 1) {
        camera.current?.easeTo({ center: [points[0].lng, points[0].lat], zoom: 15, duration: 500 });
      } else {
        const lats = points.map((p) => p.lat), lngs = points.map((p) => p.lng);
        const b: LngLatBounds = [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
        camera.current?.fitBounds(b, { padding: { top: 50, right: 50, bottom: 50, left: 50 }, maxZoom: 16, duration: 600 } as never);
      }
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.lat, store?.lng, customer?.lat, customer?.lng, me?.lat, me?.lng]);

  const first = points[0] ?? { lat: 26.85, lng: 80.95 };
  return (
    <View style={[s.wrap, { height }]}>
      <Map style={StyleSheet.absoluteFill} mapStyle={MAP_STYLE_URL} logo={false} compass={false} attribution attributionPosition={{ bottom: 4, left: 4 }} touchRotate={false} touchPitch={false}>
        <Camera ref={camera} initialViewState={{ center: [first.lng, first.lat], zoom: 13 }} />
        {store && <Marker lngLat={[store.lng, store.lat]} anchor="center"><Pin icon="storefront" bg={colors.ink} /></Marker>}
        {customer && <Marker lngLat={[customer.lng, customer.lat]} anchor="center"><Pin icon="home" bg={colors.success} /></Marker>}
        {me && <Marker lngLat={[me.lng, me.lat]} anchor="center"><Pin icon="bicycle" bg={colors.primary} size={44} /></Marker>}
      </Map>
      {(!store || !customer) && (
        <View style={s.hint}>
          <Text style={s.hintText}>
            {!store && !customer ? "Store and customer pins not set — use the Navigate links below." : !store ? "Store pin not set." : "Customer didn't pin a location — use the address below."}
          </Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { borderRadius: radius.md, overflow: "hidden", backgroundColor: colors.border, marginTop: spacing.md },
  pin: { alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#fff", elevation: 5 },
  hint: { position: "absolute", left: spacing.sm, right: spacing.sm, top: spacing.sm, backgroundColor: "rgba(26,26,26,0.82)", borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 10 },
  hintText: { color: "#fff", fontSize: 11, fontWeight: "600", textAlign: "center" },
});
