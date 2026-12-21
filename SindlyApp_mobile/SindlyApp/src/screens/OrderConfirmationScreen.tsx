import { Ionicons } from "@expo/vector-icons";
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

const QUICK_STEPS: { key: string; label: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { key: "placed", label: "Placed", icon: "document-text" },
  { key: "confirmed", label: "Confirmed", icon: "checkmark-done" },
  { key: "preparing", label: "Preparing", icon: "cube" },
  { key: "out_for_delivery", label: "On the way", icon: "bicycle" },
  { key: "delivered", label: "Delivered", icon: "gift" },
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
          <Ionicons name="checkmark" size={44} color={colors.white} />
        </View>
        <Text style={styles.title}>Order placed!</Text>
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
                  <Ionicons name={s.icon} size={16} color={active ? colors.white : colors.muted} />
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
            {order.payment_method === "cod" ? "Cash on Delivery" : "Paid online"}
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
  heroBanner: { alignItems: "center", paddingVertical: spacing.xl, marginBottom: spacing.md },
  checkCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.success,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
    borderWidth: 8,
    borderColor: colors.successSoft,
  },
  title: { ...typography.display, color: colors.ink },
  subtitle: { ...typography.body, color: colors.inkSoft, textAlign: "center", marginTop: spacing.xs },
  orderIdPill: {
    marginTop: spacing.md,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  orderIdText: { color: colors.primaryDark, fontWeight: "700", fontSize: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  sectionTitle: { ...typography.h3, color: colors.ink, marginBottom: spacing.sm },
  stepperRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.xs },
  stepItem: { alignItems: "center", flex: 1 },
  stepDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  stepDotActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepLabel: { fontSize: 10, color: colors.muted, marginTop: 4, fontWeight: "600" },
  stepLabelActive: { color: colors.primaryDark, fontWeight: "700" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
  label: { ...typography.body, color: colors.inkSoft },
  value: { ...typography.bodyBold, color: colors.ink },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
  totalLabel: { ...typography.h3, color: colors.ink },
  totalValue: { ...typography.h2, color: colors.primary },
  primaryButton: {
    width: "100%",
    minHeight: 52,
    backgroundColor: colors.primary,
    borderRadius: radius.card,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.xs,
  },
  primaryButtonText: { ...typography.h3, color: colors.white },
  secondaryButton: {
    width: "100%",
    minHeight: 52,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.card,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  secondaryButtonText: { ...typography.h3, color: colors.ink },
});
