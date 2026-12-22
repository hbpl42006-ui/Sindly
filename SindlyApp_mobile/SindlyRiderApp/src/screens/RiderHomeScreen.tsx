import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { fetchAssignments, updateAssignmentStatus } from "../api/rider";
import { DeliveryMap, toPoint } from "../components/DeliveryMap";
import { useRiderAuth } from "../context/RiderAuthContext";
import { useLocationPing } from "../hooks/useLocationPing";
import { colors, radius, spacing } from "../theme/colors";
import { DeliveryAssignment } from "../types";

const STATUS_LABEL: Record<string, string> = {
  assigned: "New request",
  accepted: "Go to store",
  picked_up: "Deliver to customer",
};

function Icon({ name, color = colors.inkSoft, size = 16 }: { name: keyof typeof Ionicons.glyphMap; color?: string; size?: number }) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function RiderHomeScreen() {
  const { rider, toggleDuty, logout } = useRiderAuth();
  const [assignments, setAssignments] = useState<DeliveryAssignment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Share live GPS (every ~6s) ONLY while a delivery is picked up / out for delivery.
  const inTransit = assignments.find((a) => a.status === "picked_up") ?? null;
  useLocationPing(Boolean(rider?.is_online && inTransit), inTransit?.id);

  const load = useCallback(async () => {
    try {
      setAssignments(await fetchAssignments());
    } catch {
      // ignore transient errors
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, [load]);

  const potential = useMemo(() => assignments.reduce((sum, a) => sum + Number(a.rider_earning || 0), 0), [assignments]);

  const handleAction = async (a: DeliveryAssignment, status: "accepted" | "rejected" | "picked_up" | "delivered") => {
    setBusyId(a.id);
    try {
      await updateAssignmentStatus(a.id, status);
      await load();
    } catch (e: any) {
      Alert.alert("Update failed", e?.response?.data?.message || "Could not update assignment.");
    } finally {
      setBusyId(null);
    }
  };

  const openMaps = (address: string, lat?: string | null, lng?: string | null) => {
    const q = lat && lng ? `${lat},${lng}` : encodeURIComponent(address || "Tamkuhi Raj");
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${q}`);
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={s.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
    >
      {/* Hero */}
      <View style={s.hero}>
        <View style={s.heroDeco1} />
        <View style={s.heroDeco2} />
        <View style={s.heroTop}>
          <View style={{ flex: 1 }}>
            <Text style={s.hello}>Hello,</Text>
            <Text style={s.name} numberOfLines={1}>{rider?.name || "Rider"}</Text>
            <Text style={s.zone}>{rider?.zone_name || "All zones"}</Text>
          </View>
          <TouchableOpacity onPress={logout} style={s.logout} hitSlop={10}>
            <Icon name="log-out-outline" color="#fff" size={18} />
          </TouchableOpacity>
        </View>

        <View style={s.dutyCard}>
          <View style={[s.dot, { backgroundColor: rider?.is_online ? "#22C55E" : colors.muted }]} />
          <View style={{ flex: 1 }}>
            <Text style={s.dutyTitle}>{rider?.is_online ? "You're online" : "You're offline"}</Text>
            <Text style={s.dutySub}>{rider?.is_online ? "Waiting for delivery requests" : "Go online to receive orders"}</Text>
          </View>
          <Switch
            value={!!rider?.is_online}
            onValueChange={(v) => toggleDuty(v)}
            trackColor={{ false: "#D8D8DC", true: "#86EFAC" }}
            thumbColor={rider?.is_online ? "#16A34A" : "#fff"}
          />
        </View>

        <View style={s.statsRow}>
          <View style={s.stat}>
            <Text style={s.statNum}>{assignments.length}</Text>
            <Text style={s.statLbl}>Active</Text>
          </View>
          <View style={s.statSep} />
          <View style={s.stat}>
            <Text style={s.statNum}>₹{potential}</Text>
            <Text style={s.statLbl}>To earn now</Text>
          </View>
        </View>
      </View>

      <Text style={s.section}>Your deliveries</Text>

      {assignments.length === 0 ? (
        <View style={s.empty}>
          <View style={s.emptyIcon}><Icon name="bicycle" color={colors.primary} size={34} /></View>
          <Text style={s.emptyTitle}>No active deliveries</Text>
          <Text style={s.emptyText}>{rider?.is_online ? "New requests will pop up here with a notification." : "Switch on duty to start receiving orders."}</Text>
        </View>
      ) : (
        assignments.map((a) => {
          const busy = busyId === a.id;
          return (
            <View key={a.id} style={s.card}>
              {/* Earning banner (Uber / Rapido style) */}
              <View style={s.earnRow}>
                <View>
                  <Text style={s.earnLbl}>{STATUS_LABEL[a.status] || a.status}</Text>
                  <Text style={s.earnAmt}>₹{a.rider_earning}</Text>
                </View>
                <View style={s.chips}>
                  <View style={s.chip}><Icon name="navigate" color={colors.primaryDark} size={13} /><Text style={s.chipTxt}>{a.distance_km != null ? `${a.distance_km} km` : "Distance n/a"}</Text></View>
                  <View style={s.chip}><Icon name="cube-outline" color={colors.primaryDark} size={13} /><Text style={s.chipTxt}>{a.items_count} item{a.items_count === 1 ? "" : "s"}</Text></View>
                </View>
              </View>

              <View style={s.metaRow}>
                <Text style={s.orderNum}>{a.order_number}</Text>
                <Text style={s.pay}>
                  {a.payment_method === "cod" ? `Collect ₹${a.total_amount} cash` : "Paid online"}
                </Text>
              </View>

              <DeliveryMap
                store={toPoint(a.merchant_latitude, a.merchant_longitude)}
                customer={toPoint(a.customer_latitude, a.customer_longitude)}
              />

              {/* Route timeline */}
              <View style={s.route}>
                <View style={s.rail}>
                  <View style={[s.node, { backgroundColor: colors.ink }]} />
                  <View style={s.line} />
                  <View style={[s.node, { backgroundColor: colors.success }]} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={s.stop}>
                    <Text style={s.stopTag}>PICKUP</Text>
                    <Text style={s.stopName}>{a.merchant_name}</Text>
                    <Text style={s.stopAddr}>{a.merchant_address || "Store location"}</Text>
                    <TouchableOpacity onPress={() => openMaps(a.merchant_address, a.merchant_latitude, a.merchant_longitude)} style={s.linkBtn}>
                      <Icon name="navigate-circle-outline" color={colors.primary} size={16} /><Text style={s.linkTxt}>Navigate to store</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={[s.stop, { marginTop: spacing.md }]}>
                    <Text style={s.stopTag}>DROP-OFF</Text>
                    <Text style={s.stopAddr}>{a.customer_address}</Text>
                    <View style={s.linksRow}>
                      <TouchableOpacity onPress={() => openMaps(a.customer_address, a.customer_latitude, a.customer_longitude)} style={s.linkBtn}>
                        <Icon name="navigate-circle-outline" color={colors.primary} size={16} /><Text style={s.linkTxt}>Navigate</Text>
                      </TouchableOpacity>
                      {!!a.customer_phone && (
                        <TouchableOpacity onPress={() => Linking.openURL(`tel:${a.customer_phone}`)} style={s.linkBtn}>
                          <Icon name="call-outline" color={colors.primary} size={16} /><Text style={s.linkTxt}>Call customer</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              </View>

              <View style={s.actions}>
                {a.status === "assigned" && (
                  <>
                    <TouchableOpacity disabled={busy} style={[s.btn, s.btnGhost]} onPress={() => handleAction(a, "rejected")}>
                      <Text style={[s.btnTxt, { color: colors.danger }]}>Reject</Text>
                    </TouchableOpacity>
                    <TouchableOpacity disabled={busy} style={[s.btn, s.btnPrimary, { flex: 2 }]} onPress={() => handleAction(a, "accepted")}>
                      {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Accept · ₹{a.rider_earning}</Text>}
                    </TouchableOpacity>
                  </>
                )}
                {a.status === "accepted" && (
                  <TouchableOpacity disabled={busy} style={[s.btn, s.btnPrimary]} onPress={() => handleAction(a, "picked_up")}>
                    {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Picked up from store</Text>}
                  </TouchableOpacity>
                )}
                {a.status === "picked_up" && (
                  <TouchableOpacity disabled={busy} style={[s.btn, s.btnSuccess]} onPress={() => handleAction(a, "delivered")}>
                    {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Delivered · collect ₹{a.rider_earning} earning</Text>}
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const shadow = { elevation: 3, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } };

const s = StyleSheet.create({
  container: { paddingBottom: 40 },
  hero: { backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingTop: 56, paddingBottom: spacing.xl, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: "hidden" },
  heroDeco1: { position: "absolute", right: -40, top: -30, width: 170, height: 170, borderRadius: 85, backgroundColor: "rgba(255,255,255,0.13)" },
  heroDeco2: { position: "absolute", left: -30, bottom: -50, width: 130, height: 130, borderRadius: 65, backgroundColor: "rgba(255,255,255,0.09)" },
  heroTop: { flexDirection: "row", alignItems: "center" },
  hello: { color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: "600" },
  name: { color: "#fff", fontSize: 26, fontWeight: "800", marginTop: 1 },
  zone: { color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 2 },
  logout: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  dutyCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderRadius: 20, padding: spacing.md, marginTop: spacing.lg, ...shadow },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dutyTitle: { fontSize: 15, fontWeight: "800", color: colors.ink },
  dutySub: { fontSize: 12, color: colors.inkSoft, marginTop: 1 },
  statsRow: { flexDirection: "row", marginTop: spacing.lg, backgroundColor: "rgba(0,0,0,0.12)", borderRadius: 16, paddingVertical: spacing.md },
  stat: { flex: 1, alignItems: "center" },
  statNum: { color: "#fff", fontSize: 22, fontWeight: "800" },
  statLbl: { color: "rgba(255,255,255,0.85)", fontSize: 11, fontWeight: "600", marginTop: 1 },
  statSep: { width: 1, backgroundColor: "rgba(255,255,255,0.3)" },
  section: { fontSize: 18, fontWeight: "800", color: colors.ink, marginTop: spacing.xl, marginBottom: spacing.sm, paddingHorizontal: spacing.lg },
  empty: { alignItems: "center", marginHorizontal: spacing.lg, backgroundColor: "#fff", borderRadius: 24, padding: spacing.xl, ...shadow },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: "#FFF3EA", alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: colors.ink, marginTop: spacing.md },
  emptyText: { fontSize: 13, color: colors.inkSoft, textAlign: "center", marginTop: 4 },
  card: { backgroundColor: "#fff", borderRadius: 24, marginHorizontal: spacing.lg, marginBottom: spacing.lg, padding: spacing.lg, ...shadow },
  earnRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "#FFF3EA", borderRadius: 18, padding: spacing.md },
  earnLbl: { fontSize: 11, fontWeight: "700", color: colors.primaryDark, letterSpacing: 0.4, textTransform: "uppercase" },
  earnAmt: { fontSize: 34, fontWeight: "900", color: colors.ink, marginTop: 1 },
  chips: { gap: 6, alignItems: "flex-end" },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#fff", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  chipTxt: { fontSize: 12, fontWeight: "700", color: colors.ink },
  metaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.md },
  orderNum: { fontSize: 12, color: colors.muted, fontWeight: "600" },
  pay: { fontSize: 12, fontWeight: "800", color: colors.ink },
  route: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  rail: { alignItems: "center", paddingTop: 4 },
  node: { width: 12, height: 12, borderRadius: 6 },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 4 },
  stop: {},
  stopTag: { fontSize: 10, fontWeight: "800", color: colors.muted, letterSpacing: 1 },
  stopName: { fontSize: 15, fontWeight: "800", color: colors.ink, marginTop: 1 },
  stopAddr: { fontSize: 13, color: colors.inkSoft, marginTop: 2, lineHeight: 18 },
  linksRow: { flexDirection: "row", gap: spacing.lg, flexWrap: "wrap" },
  linkBtn: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  linkTxt: { fontSize: 13, fontWeight: "700", color: colors.primary },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  btn: { flex: 1, paddingVertical: 15, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  btnPrimary: { backgroundColor: colors.primary },
  btnSuccess: { backgroundColor: colors.success },
  btnGhost: { backgroundColor: "#FDECEC" },
  btnTxt: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
