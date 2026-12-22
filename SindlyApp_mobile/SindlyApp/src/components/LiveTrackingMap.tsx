import { Ionicons } from "@expo/vector-icons";
import { Camera, CameraRef, LngLatBounds, Map, Marker } from "@maplibre/maplibre-react-native";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../theme/colors";

export type Point = { lat: number; lng: number };

// OpenFreeMap: free OpenStreetMap-based vector tiles, no API key, no account, no card.
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

const MOVE_MS = 1200;

function haversineM(a: Point, b: Point) {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Smoothly glides a marker from its previous position to each new GPS fix. */
function useAnimatedPoint(target: Point | null): Point | null {
  const [shown, setShown] = useState<Point | null>(target);
  const from = useRef<Point | null>(target);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (!target) {
      setShown(null);
      from.current = null;
      return;
    }
    const start = from.current;
    if (!start || haversineM(start, target) > 2000) {
      from.current = target; // first fix (or a jump): no animation
      setShown(target);
      return;
    }
    const t0 = Date.now();
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / MOVE_MS);
      const e = 1 - (1 - k) * (1 - k); // ease-out
      const p = { lat: start.lat + (target.lat - start.lat) * e, lng: start.lng + (target.lng - start.lng) * e };
      from.current = p;
      setShown(p);
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.lat, target?.lng]);

  return shown;
}

function Pin({ icon, bg, size = 40 }: { icon: keyof typeof Ionicons.glyphMap; bg: string; size?: number }) {
  return (
    <View style={[s.pin, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Ionicons name={icon} size={size * 0.5} color={colors.white} />
    </View>
  );
}

function boundsOf(points: Point[]): LngLatBounds {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

/**
 * Live delivery map: store, customer address and the rider's moving marker.
 * Camera auto-fits so every known point stays visible.
 */
export function LiveTrackingMap({
  store,
  customer,
  rider,
  height = 280,
}: {
  store: Point | null;
  customer: Point | null;
  rider: Point | null;
  height?: number;
}) {
  const camera = useRef<CameraRef>(null);
  const animRider = useAnimatedPoint(rider);
  const lastFitRider = useRef<Point | null>(null);
  const fittedOnce = useRef(false);

  const points = [store, customer, rider].filter(Boolean) as Point[];

  // Fit once on first layout, then again only when the rider has moved a meaningful distance.
  useEffect(() => {
    if (!points.length) return;
    const moved = rider && (!lastFitRider.current || haversineM(lastFitRider.current, rider) > 60);
    if (fittedOnce.current && !moved) return;
    fittedOnce.current = true;
    lastFitRider.current = rider;
    const t = setTimeout(() => {
      if (points.length === 1) {
        camera.current?.easeTo({ center: [points[0].lng, points[0].lat], zoom: 15, duration: 600 });
      } else {
        camera.current?.fitBounds(boundsOf(points), {
          padding: { top: 60, right: 60, bottom: 60, left: 60 },
          maxZoom: 16,
          duration: 700,
        } as never);
      }
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.lat, store?.lng, customer?.lat, customer?.lng, rider?.lat, rider?.lng]);

  const first = points[0] ?? { lat: 26.85, lng: 80.95 };

  return (
    <View style={[s.wrap, { height }]}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={MAP_STYLE_URL}
        logo={false}
        compass={false}
        attribution
        attributionPosition={{ bottom: 6, left: 6 }}
        touchRotate={false}
        touchPitch={false}
      >
        <Camera ref={camera} initialViewState={{ center: [first.lng, first.lat], zoom: 13 }} />
        {store && (
          <Marker lngLat={[store.lng, store.lat]} anchor="center">
            <Pin icon="storefront" bg={colors.ink} />
          </Marker>
        )}
        {customer && (
          <Marker lngLat={[customer.lng, customer.lat]} anchor="center">
            <Pin icon="home" bg={colors.success} />
          </Marker>
        )}
        {animRider && (
          <Marker lngLat={[animRider.lng, animRider.lat]} anchor="center">
            <Pin icon="bicycle" bg={colors.primary} size={48} />
          </Marker>
        )}
      </Map>
      {!rider && (
        <View style={s.hint}>
          <Text style={s.hintText}>Waiting for the rider's live location…</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { borderRadius: radius.card, overflow: "hidden", backgroundColor: colors.skeleton, marginBottom: spacing.lg },
  pin: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.white,
    elevation: 5,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  hint: { position: "absolute", left: spacing.md, right: spacing.md, top: spacing.md, backgroundColor: "rgba(26,26,26,0.82)", borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 12 },
  hintText: { color: colors.white, fontSize: 12, fontWeight: "600", textAlign: "center" },
});
