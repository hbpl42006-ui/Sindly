import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { CartStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";

type Props = NativeStackScreenProps<CartStackParamList, "OrderConfirmation">;

const QUICK_STEPS = [
  { key: "placed", label: "Placed", icon: "📝" },
  { key: "confirmed", label: "Confirmed", icon: "✅" },
  { key: "preparing", label: "Preparing", icon: "📦" },
  { key: "out_for_delivery", label: "On the way", icon: "🛵" },
  { key: "delivered", label: "Delivered", icon: "🎉" },
];

export function OrderConfirmationScreen({ route, navigation }: Props) {
  const { order } = route.params;

  const handleTrackOrder = () => {
    const parent = navigation.getParent();
    navigation.popToTop();
    parent?.navigate("AccountTab", {
      screen: "OrderDetail",
      params: { orderId: order.id },
    });
  };

  const handleContinueShopping = () => {
    const parent = navigation.getParent();
    navigation.popToTop();
    parent?.navigate("HomeTab");
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.heroBanner}>
        <View style={styles.checkCircle}>
          <Text style={styles.emoji}>🎉</Text>
        </View>
        <Text style={styles.title}>Order Placed!</Text>
        <Text style={styles.subtitle}>
          Thank you for ordering from {order.merchant_name_snapshot}.
        </Text>
        <View style={styles.orderIdPill}>
          <Text style={styles.orderIdText}>{order.order_number}</Text>
        </View>
      </View>

      {/* Mini horizontal progress preview */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Order Progress</Text>
        <View style={styles.stepperRow}>
          {QUICK_STEPS.map((s, idx) => {
            const active = idx === 0;
            return (
              <View key={s.key} style={styles.stepItem}>
                <View style={[styles.stepDot, active && styles.stepDotActive]}>
                  <Text style={styles.stepIcon}>{s.icon}</Text>
                </View>
                <Text
                  style={[styles.stepLabel, active && styles.stepLabelActive]}
                  numberOfLines={1}
                >
                  {s.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Order Summary</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Items</Text>
          <Text style={styles.value}>{order.total_quantity} item(s)</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Payment</Text>
          <Text style={styles.value}>
            {order.payment_method === "cod" ? "Cash on Delivery" : "Online"}
          </Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.totalLabel}>Total Amount</Text>
          <Text style={styles.totalValue}>₹{order.total_amount}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={handleTrackOrder}
        activeOpacity={0.9}
      >
        <Text style={styles.primaryButtonText}>Track Order</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={handleContinueShopping}
        activeOpacity={0.9}
      >
        <Text style={styles.secondaryButtonText}>Continue Shopping</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    backgroundColor: colors.background,
    justifyContent: "center",
  },
  heroBanner: {
    backgroundColor: colors.headerDark,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: "center",
    marginBottom: spacing.md,
    ...shadow.card,
  },
  checkCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.headerMid,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  emoji: { fontSize: 36 },
  title: { ...typography.h1, color: "#FFFFFF" },
  subtitle: {
    ...typography.body,
    color: "#E8D7CE",
    textAlign: "center",
    marginTop: spacing.xs,
  },
  orderIdPill: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  orderIdText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 12,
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
  stepperRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.xs,
  },
  stepItem: {
    alignItems: "center",
    flex: 1,
  },
  stepDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.creamDeep,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  stepDotActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  stepIcon: { fontSize: 16 },
  stepLabel: {
    fontSize: 10,
    color: colors.muted,
    marginTop: 4,
    fontWeight: "600",
  },
  stepLabelActive: {
    color: colors.primaryDark,
    fontWeight: "700",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  label: { ...typography.body, color: colors.inkSoft },
  value: { ...typography.bodyBold, color: colors.ink },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  totalLabel: { ...typography.h3, color: colors.ink },
  totalValue: { ...typography.h2, color: colors.primary },
  primaryButton: {
    width: "100%",
    backgroundColor: colors.primary,
    paddingVertical: spacing.md + 2,
    borderRadius: radius.pill,
    alignItems: "center",
    marginTop: spacing.xs,
  },
  primaryButtonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
  secondaryButton: {
    width: "100%",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  secondaryButtonText: { color: colors.ink, fontWeight: "700", fontSize: 15 },
});
