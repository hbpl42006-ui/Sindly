import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Skeleton } from "./Skeleton";
import { colors, radius, spacing, typography } from "../theme/colors";

export function LoadingView({ label = "Loading..." }: { label?: string }) {
  return (
    <View style={styles.skelWrap}>
      <Skeleton style={{ height: 44, borderRadius: radius.pill, marginBottom: spacing.lg }} />
      <Skeleton style={{ height: 120, borderRadius: radius.xl, marginBottom: spacing.lg }} />
      <View style={{ flexDirection: "row", gap: spacing.md, marginBottom: spacing.lg }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} style={{ width: 62, height: 62, borderRadius: 31 }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: spacing.md }}>
        <Skeleton style={{ flex: 1, height: 180, borderRadius: radius.card }} />
        <Skeleton style={{ flex: 1, height: 180, borderRadius: radius.card }} />
      </View>
      <View style={styles.skelLabel}>
        <ActivityIndicator color={colors.primary} size="small" />
        <Text style={styles.label}>{label}</Text>
      </View>
    </View>
  );
}

export function ErrorView({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.center}>
      <View style={[styles.iconCircle, styles.errorCircle]}>
        <Ionicons name="alert-circle-outline" size={34} color={colors.danger} />
      </View>
      <Text style={styles.errorText}>{message}</Text>
      {onRetry && (
        <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function EmptyView({ message }: { message: string }) {
  return (
    <View style={styles.center}>
      <View style={styles.iconCircle}>
        <Ionicons name="basket-outline" size={34} color={colors.muted} />
      </View>
      <Text style={styles.label}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  skelWrap: { flex: 1, padding: spacing.lg, backgroundColor: colors.background },
  skelLabel: { flexDirection: "row", gap: spacing.sm, justifyContent: "center", alignItems: "center", marginTop: spacing.xl },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  errorCircle: {
    backgroundColor: colors.dangerSoft,
  },
  emoji: {
    fontSize: 30,
  },
  label: {
    ...typography.body,
    color: colors.inkSoft,
    textAlign: "center",
    lineHeight: 20,
  },
  errorText: {
    ...typography.bodyBold,
    color: colors.danger,
    textAlign: "center",
    marginBottom: spacing.lg,
    lineHeight: 20,
  },
  retryButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.button,
    minHeight: 44,
    justifyContent: "center",
  },
  retryText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 14,
  },
});
