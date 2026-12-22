import React from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View } from "react-native";
import { colors, radius, spacing, typography } from "../theme/colors";
import { OrderStatus } from "./types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "New",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready: "Ready",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const NEXT_ACTION_LABEL: Record<OrderStatus, string> = {
  placed: "Mark New",
  confirmed: "Accept order",
  preparing: "Start preparing",
  ready: "Mark ready",
  out_for_delivery: "Out for delivery",
  delivered: "Mark delivered",
  cancelled: "Cancel order",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const bg =
    status === "delivered" ? colors.successSoft : status === "cancelled" ? colors.dangerSoft : colors.primarySoft;
  const fg = status === "delivered" ? colors.success : status === "cancelled" ? colors.danger : colors.primaryDark;
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color: fg }]}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "ghost" | "danger";
}) {
  const bg = variant === "primary" ? colors.primary : variant === "danger" ? colors.dangerSoft : colors.surface;
  const fg = variant === "primary" ? colors.white : variant === "danger" ? colors.danger : colors.primary;
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.5 : 1 },
        variant === "ghost" && { borderWidth: 1, borderColor: colors.primaryRing },
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{title}</Text>}
    </TouchableOpacity>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} {...props} style={[s.input, props.style]} />
    </View>
  );
}

export const money = (v: string | number) => `₹${Number(v).toFixed(2)}`;

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  pad: { padding: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  h2: { ...typography.h2, color: colors.ink },
  h3: { ...typography.h3, color: colors.ink },
  body: { ...typography.body, color: colors.inkSoft },
  bold: { ...typography.bodyBold, color: colors.ink },
  row: { flexDirection: "row", alignItems: "center" },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { fontSize: 12, fontWeight: "700" },
  btn: { height: 48, borderRadius: radius.button, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.lg },
  btnText: { fontSize: 15, fontWeight: "700" },
  label: { ...typography.captionBold, color: colors.inkSoft, marginBottom: 6 },
  input: {
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.ink,
  },
  error: { color: colors.danger, ...typography.caption, marginBottom: spacing.sm },
  empty: { textAlign: "center", color: colors.inkSoft, marginTop: spacing.xxl },
});
