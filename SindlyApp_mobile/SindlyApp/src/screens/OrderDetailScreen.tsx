import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, LayoutAnimation, ScrollView, StyleSheet, Text, View } from "react-native";
import { extractApiError } from "../api/errors";
import { fetchOrderDetail } from "../api/orders";
import { LiveTrackingMap } from "../components/LiveTrackingMap";
import { subscribeToOrder } from "../api/realtimeClient";
import { ErrorView, LoadingView } from "../components/StateView";
import { AccountStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { OrderDetail, OrderStatus } from "../types";

type Props = NativeStackScreenProps<AccountStackParamList, "OrderDetail">;

const ORDER_STEPS: { status: OrderStatus; label: string; icon: string }[] = [
  { status: "placed", label: "Order Placed", icon: "📝" },
  { status: "confirmed", label: "Confirmed by Store", icon: "✅" },
  { status: "preparing", label: "Preparing Your Order", icon: "📦" },
  { status: "ready", label: "Ready for Pickup", icon: "🛍️" },
  { status: "out_for_delivery", label: "Out for Delivery", icon: "🛵" },
  { status: "delivered", label: "Delivered", icon: "🎉" },
];

/** Pulsing ring around the current step. */
function PulseRing() {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: 1400, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pulse,
        {
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }],
        },
      ]}
    />
  );
}

export function OrderDetailScreen({ route }: Props) {
  const { orderId } = route.params;
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [liveCoords, setLiveCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchOrderDetail(orderId);
      setOrder(data);
    } catch (e) {
      setError(extractApiError(e, "Could not load order details."));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  // Real-time WebSocket subscription for instant status & rider location updates
  useEffect(() => {
    const unsubscribe = subscribeToOrder(orderId, (msg) => {
      if (msg.type === "order_status_update") {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setOrder((prev) => {
          if (!prev) return prev;
          const nextStatus = msg.status as OrderStatus;
          const alreadyLogged = prev.status_history.some(
            (h) => h.status === nextStatus
          );
          return {
            ...prev,
            status: nextStatus,
            payment_status: msg.payment_status as OrderDetail["payment_status"],
            status_history: alreadyLogged
              ? prev.status_history
              : [
                  ...prev.status_history,
                  {
                    id: Date.now(),
                    status: nextStatus,
                    note: msg.note,
                    changed_at: msg.timestamp,
                  },
                ],
          };
        });
      } else if (msg.type === "rider_location_update") {
        setLiveCoords({ lat: msg.lat, lng: msg.lng });
      }
    });
    return unsubscribe;
  }, [orderId]);

  if (loading) return <LoadingView label="Loading order..." />;
  if (error || !order) {
    return <ErrorView message={error ?? "Order not found."} onRetry={load} />;
  }

  const isCancelled = order.status === "cancelled";
  const currentStepIndex = ORDER_STEPS.findIndex(
    (s) => s.status === order.status
  );
  const historyMap = new Map(
    order.status_history.map((h) => [h.status, h])
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Header card with Store -> Rider -> You route */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.flex}>
            <Text style={styles.orderNumber}>{order.order_number}</Text>
            <Text style={styles.merchant}>{order.merchant_name_snapshot}</Text>
          </View>
          <View
            style={[
              styles.statusPill,
              isCancelled && { backgroundColor: colors.dangerSoft },
              order.status === "delivered" && { backgroundColor: colors.successSoft },
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                isCancelled && { color: colors.danger },
                order.status === "delivered" && { color: colors.success },
              ]}
            >
              {order.status === "payment_pending"
                ? "AWAITING PAYMENT"
                : order.status.replace(/_/g, " ").toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.routeBar}>
          <View style={styles.routePoint}>
            <View style={[styles.routeIcon, styles.routeIconOn]}>
              <Ionicons name="storefront" size={18} color={colors.white} />
            </View>
            <Text style={styles.routeLabel}>Store</Text>
          </View>
          <View style={[styles.routeLine, currentStepIndex >= 2 && styles.routeLineOn]} />
          <View style={styles.routePoint}>
            <View style={[styles.routeIcon, order.status === "out_for_delivery" && styles.routeIconOn]}>
              <Ionicons
                name="bicycle"
                size={18}
                color={order.status === "out_for_delivery" ? colors.white : colors.muted}
              />
            </View>
            <Text style={styles.routeLabel}>
              {order.status === "out_for_delivery" ? "On the way" : "Rider"}
            </Text>
          </View>
          <View style={[styles.routeLine, order.status === "delivered" && styles.routeLineOn]} />
          <View style={styles.routePoint}>
            <View style={[styles.routeIcon, order.status === "delivered" && styles.routeIconOn]}>
              <Ionicons
                name="home"
                size={18}
                color={order.status === "delivered" ? colors.white : colors.muted}
              />
            </View>
            <Text style={styles.routeLabel}>You</Text>
          </View>
        </View>
      </View>

      {/* Live map: only while the order is out for delivery */}
      {order.status === "out_for_delivery" && (
        <LiveTrackingMap
          store={
            order.store_latitude != null && order.store_longitude != null
              ? { lat: order.store_latitude, lng: order.store_longitude }
              : null
          }
          customer={
            order.latitude_snapshot && order.longitude_snapshot
              ? { lat: Number(order.latitude_snapshot), lng: Number(order.longitude_snapshot) }
              : null
          }
          rider={liveCoords ?? (order.rider_location ? { lat: order.rider_location.lat, lng: order.rider_location.lng } : null)}
        />
      )}

      {/* Vertical Progress Stepper */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Order Tracking</Text>
        {isCancelled ? (
          <View style={styles.cancelledBox}>
            <Ionicons name="close-circle" size={20} color={colors.danger} />
            <Text style={styles.cancelledText}>This order was cancelled.</Text>
          </View>
        ) : (
          ORDER_STEPS.map((step, index) => {
            const completed = index <= currentStepIndex;
            const isCurrent = index === currentStepIndex;
            const isLast = index === ORDER_STEPS.length - 1;
            const hist = historyMap.get(step.status);

            return (
              <View key={step.status} style={styles.stepRow}>
                <View style={styles.stepIndicatorCol}>
                  <View style={styles.dotWrap}>
                    {isCurrent && order.status !== "delivered" && <PulseRing />}
                    <View
                      style={[
                        styles.stepCircle,
                        completed && !isCurrent && styles.stepCircleDone,
                        isCurrent && styles.stepCircleCurrent,
                        isCurrent && order.status === "delivered" && styles.stepCircleDone,
                      ]}
                    >
                      {completed && (!isCurrent || order.status === "delivered") && (
                        <Ionicons name="checkmark" size={16} color={colors.white} />
                      )}
                      {isCurrent && order.status !== "delivered" && <View style={styles.currentCore} />}
                    </View>
                  </View>
                  {!isLast && (
                    <View
                      style={[
                        styles.stepLine,
                        index < currentStepIndex && styles.stepLineDone,
                      ]}
                    />
                  )}
                </View>

                <View style={styles.stepContent}>
                  <Text
                    style={[
                      styles.stepTitle,
                      completed && styles.stepTitleDone,
                    ]}
                  >
                    {step.label}
                  </Text>
                  {hist ? (
                    <Text style={styles.stepTime}>
                      {new Date(hist.changed_at).toLocaleString()}
                    </Text>
                  ) : (
                    <Text style={styles.stepPending}>Pending</Text>
                  )}
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Delivery Address */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Delivery Address</Text>
        <View style={styles.addrRow}>
          <Ionicons name="location" size={16} color={colors.primary} />
          <Text style={styles.bodyBold}>{order.address_label_snapshot.toUpperCase()}</Text>
        </View>
        <Text style={styles.body}>{order.address_line_snapshot}</Text>
        {order.landmark_snapshot ? (
          <Text style={styles.meta}>Near {order.landmark_snapshot}</Text>
        ) : null}
        <Text style={styles.meta}>
          {order.city_snapshot} - {order.pincode_snapshot}
          {order.zone_name_snapshot ? ` · ${order.zone_name_snapshot}` : ""}
        </Text>
        {order.notes ? (
          <Text style={styles.notes}>Note: {order.notes}</Text>
        ) : null}
      </View>

      {/* Items & Breakdown */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Order Items</Text>
        {order.items.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <View style={styles.qtyBadge}>
              <Text style={styles.qtyBadgeText}>{item.quantity}×</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.bodyBold}>{item.product_name_snapshot}</Text>
              <Text style={styles.meta}>
                {item.variant_name_snapshot} · ₹{item.unit_price_snapshot}
              </Text>
            </View>
            <Text style={styles.bodyBold}>₹{item.line_total}</Text>
          </View>
        ))}

        <View style={styles.divider} />
        <View style={styles.summaryRow}>
          <Text style={styles.meta}>Subtotal</Text>
          <Text style={styles.bodyBold}>₹{order.subtotal}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.meta}>Delivery Fee</Text>
          <Text style={styles.freeText}>
            {Number(order.delivery_fee) === 0 ? "FREE" : `₹${order.delivery_fee}`}
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.meta}>
            Payment ({order.payment_method.toUpperCase()})
          </Text>
          <Text style={styles.bodyBold}>{order.payment_status.toUpperCase()}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryRow}>
          <Text style={styles.sectionTitle}>Total</Text>
          <Text style={styles.total}>₹{order.total_amount}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    padding: spacing.lg,
    backgroundColor: colors.background,
    paddingBottom: spacing.xxl,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.raised,
  },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  orderNumber: { ...typography.caption, color: colors.muted },
  merchant: { ...typography.h2, color: colors.ink, marginTop: 2 },
  statusPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  statusPillText: { color: colors.primaryDark, fontSize: 11, fontWeight: "800" },
  routeBar: { flexDirection: "row", alignItems: "center", marginTop: spacing.lg },
  routePoint: { alignItems: "center", width: 56 },
  routeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  routeIconOn: { backgroundColor: colors.primary },
  routeLabel: { ...typography.captionBold, color: colors.inkSoft, marginTop: 4 },
  routeLine: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.border, marginBottom: 18 },
  routeLineOn: { backgroundColor: colors.primary },
  riderCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  riderIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  addrRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  dotWrap: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  pulse: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  currentCore: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  cancelledBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  cancelledText: { ...typography.bodyBold, color: colors.danger },
  stepRow: { flexDirection: "row", alignItems: "flex-start" },
  stepIndicatorCol: { alignItems: "center", marginRight: spacing.md },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCircleDone: { backgroundColor: colors.success, borderColor: colors.success },
  stepCircleCurrent: { backgroundColor: colors.surface, borderColor: colors.primary },
  stepEmoji: { fontSize: 14, color: "transparent", fontWeight: "800" },
  stepCheckDone: { color: colors.white },
  stepLine: {
    width: 2,
    height: 24,
    backgroundColor: colors.border,
  },
  stepLineDone: { backgroundColor: colors.success },
  stepContent: { flex: 1, paddingTop: 4, paddingBottom: spacing.md },
  stepTitle: { ...typography.bodyBold, color: colors.muted },
  stepTitleDone: { color: colors.ink },
  stepTime: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  stepPending: { ...typography.caption, color: colors.muted, marginTop: 2 },
  bodyBold: { ...typography.bodyBold, color: colors.ink },
  body: { ...typography.body, color: colors.inkSoft, marginTop: 2 },
  meta: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  notes: {
    ...typography.caption,
    color: colors.primaryDark,
    marginTop: spacing.xs,
    fontWeight: "600",
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 5,
    gap: spacing.sm,
  },
  qtyBadge: {
    backgroundColor: colors.creamDeep,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  qtyBadgeText: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 2,
  },
  freeText: { ...typography.bodyBold, color: colors.success },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  total: { ...typography.h2, color: colors.primary },
});
