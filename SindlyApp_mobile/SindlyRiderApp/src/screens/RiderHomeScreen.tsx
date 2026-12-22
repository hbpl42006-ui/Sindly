import React, { useCallback, useEffect, useState } from "react";
import {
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
import {
  fetchAssignments,
  updateAssignmentStatus,
} from "../api/rider";
import { DeliveryMap, toPoint } from "../components/DeliveryMap";
import { useRiderAuth } from "../context/RiderAuthContext";
import { useLocationPing } from "../hooks/useLocationPing";
import { colors, radius, spacing, typography } from "../theme/colors";
import { DeliveryAssignment } from "../types";

export function RiderHomeScreen() {
  const { rider, toggleDuty, logout } = useRiderAuth();
  const [assignments, setAssignments] = useState<DeliveryAssignment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const activeAssignment = assignments[0] ?? null;

  // Share live GPS (every ~6s) ONLY while a delivery is picked up / out for delivery.
  const inTransit = assignments.find((a) => a.status === "picked_up") ?? null;
  useLocationPing(Boolean(rider?.is_online && inTransit), inTransit?.id);

  const load = useCallback(async () => {
    try {
      const list = await fetchAssignments();
      setAssignments(list);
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

  const handleAction = async (
    assignment: DeliveryAssignment,
    status: "accepted" | "rejected" | "picked_up" | "delivered"
  ) => {
    setBusyId(assignment.id);
    try {
      await updateAssignmentStatus(assignment.id, status);
      await load();
    } catch (e: any) {
      Alert.alert(
        "Update failed",
        e?.response?.data?.message || "Could not update assignment."
      );
    } finally {
      setBusyId(null);
    }
  };

  const openMaps = (address: string, lat?: string | null, lng?: string | null) => {
    const query =
      lat && lng ? `${lat},${lng}` : encodeURIComponent(address || "Lucknow");
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${query}`);
  };

  const callCustomer = (phone: string) => {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`);
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
        />
      }
    >
      {/* Duty Toggle Header */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.name}>{rider?.name}</Text>
            <Text style={styles.meta}>
              {rider?.phone_number} · {rider?.zone_name || "All Zones"}
            </Text>
          </View>
          <TouchableOpacity onPress={logout}>
            <Text style={styles.logout}>Logout</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.rowBetween, styles.dutyRow]}>
          <View>
            <Text style={styles.dutyLabel}>
              {rider?.is_online ? "🟢 On Duty (Online)" : "⚫ Off Duty (Offline)"}
            </Text>
            <Text style={styles.meta}>
              {rider?.is_online
                ? "You can receive delivery assignments."
                : "Go online to receive orders."}
            </Text>
          </View>
          <Switch
            value={Boolean(rider?.is_online)}
            onValueChange={(val) => toggleDuty(val)}
            trackColor={{ false: colors.border, true: "#86EFAC" }}
            thumbColor={rider?.is_online ? colors.success : "#FFFFFF"}
          />
        </View>
      </View>

      {/* Active Assignments */}
      <Text style={styles.sectionTitle}>
        Active Assignments ({assignments.length})
      </Text>

      {assignments.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            No active deliveries right now. Pull down to refresh.
          </Text>
        </View>
      ) : (
        assignments.map((a) => (
          <View key={a.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.orderNum}>{a.order_number}</Text>
              <Text style={styles.badge}>
                {a.status.replace(/_/g, " ").toUpperCase()}
              </Text>
            </View>

            <Text style={styles.meta}>
              {a.items_count} item(s) · ₹{a.total_amount} ·{" "}
              {a.payment_method.toUpperCase()}
            </Text>

            {(a.status === "accepted" || a.status === "picked_up" || a.status === "assigned") && (
              <DeliveryMap
                store={toPoint(a.merchant_latitude, a.merchant_longitude)}
                customer={toPoint(a.customer_latitude, a.customer_longitude)}
              />
            )}

            <View style={styles.addressBlock}>
              <Text style={styles.addrTitle}>Pickup: {a.merchant_name}</Text>
              <Text style={styles.addrText}>
                {a.merchant_address || "Store location"}
              </Text>
              <TouchableOpacity
                onPress={() =>
                  openMaps(a.merchant_address, a.merchant_latitude, a.merchant_longitude)
                }
              >
                <Text style={styles.link}>Open Store in Maps →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.addressBlock}>
              <Text style={styles.addrTitle}>Drop-off: Customer</Text>
              <Text style={styles.addrText}>{a.customer_address}</Text>
              <View style={styles.linksRow}>
                <TouchableOpacity
                  onPress={() =>
                    openMaps(
                      a.customer_address,
                      a.customer_latitude,
                      a.customer_longitude
                    )
                  }
                >
                  <Text style={styles.link}>Navigate →</Text>
                </TouchableOpacity>
                {a.customer_phone ? (
                  <TouchableOpacity onPress={() => callCustomer(a.customer_phone)}>
                    <Text style={styles.link}>Call {a.customer_phone}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <View style={styles.actionsRow}>
              {a.status === "assigned" && (
                <>
                  <TouchableOpacity
                    disabled={busyId === a.id}
                    style={[styles.btn, styles.btnPrimary]}
                    onPress={() => handleAction(a, "accepted")}
                  >
                    <Text style={styles.btnText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={busyId === a.id}
                    style={[styles.btn, styles.btnDanger]}
                    onPress={() => handleAction(a, "rejected")}
                  >
                    <Text style={styles.btnText}>Reject</Text>
                  </TouchableOpacity>
                </>
              )}

              {a.status === "accepted" && (
                <TouchableOpacity
                  disabled={busyId === a.id}
                  style={[styles.btn, styles.btnPrimary]}
                  onPress={() => handleAction(a, "picked_up")}
                >
                  <Text style={styles.btnText}>Mark Picked Up</Text>
                </TouchableOpacity>
              )}

              {a.status === "picked_up" && (
                <TouchableOpacity
                  disabled={busyId === a.id}
                  style={[styles.btn, styles.btnSuccess]}
                  onPress={() => handleAction(a, "delivered")}
                >
                  <Text style={styles.btnText}>Mark Delivered</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  name: { ...typography.h2, color: colors.ink },
  meta: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  logout: { ...typography.bodyBold, color: colors.danger },
  dutyRow: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  dutyLabel: { ...typography.bodyBold, color: colors.ink },
  sectionTitle: { ...typography.h3, color: colors.ink, marginBottom: spacing.sm },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: { ...typography.body, color: colors.muted, textAlign: "center" },
  orderNum: { ...typography.h3, color: colors.ink },
  badge: {
    ...typography.caption,
    fontWeight: "700",
    color: colors.primaryDark,
    backgroundColor: "#FFF3EC",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  addressBlock: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  addrTitle: { ...typography.bodyBold, color: colors.ink },
  addrText: { ...typography.body, color: colors.inkSoft, marginTop: 2 },
  linksRow: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.xs },
  link: { ...typography.bodyBold, color: colors.primary, marginTop: 4 },
  actionsRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  btn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: "center",
  },
  btnPrimary: { backgroundColor: colors.primary },
  btnSuccess: { backgroundColor: colors.success },
  btnDanger: { backgroundColor: colors.danger },
  btnText: { color: "#FFFFFF", fontWeight: "700" },
});
