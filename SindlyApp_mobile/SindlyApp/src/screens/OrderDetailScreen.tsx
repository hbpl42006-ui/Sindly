import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { extractApiError } from "../api/errors";
import { fetchOrderDetail } from "../api/orders";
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
      {/* Dark warm header banner with route concept */}
      <View style={styles.heroCard}>
        <Text style={styles.orderNumber}>{order.order_number}</Text>
        <Text style={styles.merchant}>{order.merchant_name_snapshot}</Text>
        <View style={styles.statusPill}>
          <Text style={styles.statusPillText}>
            {order.status.replace(/_/g, " ").toUpperCase()}
          </Text>
        </View>

        {/* Simple route visual: Store -> Rider -> Customer */}
        <View style={styles.routeBar}>
          <View style={styles.routePoint}>
            <Text style={styles.routeEmoji}>🏪</Text>
            <Text style={styles.routeLabel}>Store</Text>
          </View>
          <View style={styles.routeLine} />
          <View style={styles.routePoint}>
            <Text style={styles.routeEmoji}>🛵</Text>
            <Text style={styles.routeLabel}>
              {order.status === "out_for_delivery" ? "On the way" : "Rider"}
            </Text>
          </View>
          <View style={styles.routeLine} />
          <View style={styles.routePoint}>
            <Text style={styles.routeEmoji}>🏠</Text>
            <Text style={styles.routeLabel}>You</Text>
          </View>
        </View>
        {liveCoords && (
          <Text style={{ color: "#FFD2B8", fontSize: 11, marginTop: 8, textAlign: "center" }}>
            Live rider location: {liveCoords.lat.toFixed(4)}, {liveCoords.lng.toFixed(4)}
          </Text>
        )}
      </View>

      {/* Vertical Progress Stepper */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Order Tracking</Text>
        {isCancelled ? (
          <View style={styles.cancelledBox}>
            <Text style={styles.cancelledText}>
              ❌ This order was cancelled.
            </Text>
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
                  <View
                    style={[
                      styles.stepCircle,
                      completed && styles.stepCircleDone,
                      isCurrent && styles.stepCircleCurrent,
                    ]}
                  >
                    <Text
                      style={[
                        styles.stepEmoji,
                        completed && styles.stepCheckDone,
                      ]}
                    >
                      {completed ? "✓" : ""}
                    </Text>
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
        <Text style={styles.bodyBold}>
          📍 {order.address_label_snapshot.toUpperCase()}
        </Text>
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
    backgroundColor: colors.headerDark,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  orderNumber: { ...typography.caption, color: "#E8D7CE" },
  merchant: { ...typography.h2, color: "#FFFFFF", marginTop: 2 },
  statusPill: {
    alignSelf: "flex-start",
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    marginTop: spacing.sm,
  },
  statusPillText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  routeBar: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.headerMid,
  },
  routePoint: { alignItems: "center" },
  routeEmoji: { fontSize: 20 },
  routeLabel: { fontSize: 10, color: "#E8D7CE", marginTop: 2, fontWeight: "600" },
  routeLine: {
    flex: 1,
    height: 2,
    backgroundColor: colors.primaryLight,
    marginHorizontal: spacing.sm,
    opacity: 0.7,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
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
    backgroundColor: colors.dangerSoft,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  cancelledText: { ...typography.bodyBold, color: colors.danger },
  stepRow: { flexDirection: "row", alignItems: "flex-start" },
  stepIndicatorCol: { alignItems: "center", marginRight: spacing.md },
  stepCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCircleDone: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stepCircleCurrent: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  stepEmoji: { fontSize: 14, color: "transparent", fontWeight: "800" },
  stepCheckDone: { color: "#FFFFFF" },
  stepLine: {
    width: 2,
    height: 24,
    backgroundColor: colors.border,
  },
  stepLineDone: {
    backgroundColor: colors.primary,
  },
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
