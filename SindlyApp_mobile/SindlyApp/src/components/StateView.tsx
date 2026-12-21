import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, radius, spacing, typography } from "../theme/colors";

export function LoadingView({ label = "Loading..." }: { label?: string }) {
  return (
    <View style={styles.center}>
      <View style={styles.iconCircle}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
      <Text style={styles.label}>{label}</Text>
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
        <Text style={styles.emoji}>⚠️</Text>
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
        <Text style={styles.emoji}>🧺</Text>
      </View>
      <Text style={styles.label}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
    borderRadius: radius.pill,
  },
  retryText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
});
