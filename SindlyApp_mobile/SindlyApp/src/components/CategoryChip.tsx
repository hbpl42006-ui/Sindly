import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, radius, spacing, typography } from "../theme/colors";

function getCategoryEmoji(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes("all")) return "✨";
  if (lower.includes("grocery") || lower.includes("staple")) return "🛒";
  if (lower.includes("fruit") || lower.includes("veg")) return "🥬";
  if (lower.includes("dairy") || lower.includes("egg") || lower.includes("milk")) return "🥛";
  if (lower.includes("snack") || lower.includes("chip")) return "🍿";
  if (lower.includes("drink") || lower.includes("bev")) return "🥤";
  return "🛍️";
}

const TINTS = ["#FFF0E6", "#E8F6EE", "#FFF5D6", "#EAF1FF", "#FCEBF3", "#F1ECFF"];

export function CategoryChip({
  label,
  active,
  onPress,
  variant = "pill",
  index = 0,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  /** "circle" = icon-in-circle with label below (Home); "pill" = filter chip (Search). */
  variant?: "pill" | "circle";
  index?: number;
}) {
  if (variant === "circle") {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={styles.circleItem}>
        <View
          style={[
            styles.circle,
            { backgroundColor: TINTS[index % TINTS.length] },
            active && styles.circleActive,
          ]}
        >
          <Text style={styles.circleIcon}>{getCategoryEmoji(label)}</Text>
        </View>
        <Text style={[styles.circleLabel, active && styles.circleLabelActive]} numberOfLines={1}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  }
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={styles.chipIcon}>{getCategoryEmoji(label)}</Text>
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  circleItem: { width: 72, alignItems: "center", marginRight: spacing.md },
  circle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  circleActive: { borderColor: colors.primary },
  circleIcon: { fontSize: 26 },
  circleLabel: { ...typography.captionBold, color: colors.inkSoft, marginTop: 6, textAlign: "center" },
  circleLabelActive: { color: colors.primary },

  chip: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
    gap: 6,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipIcon: { fontSize: 14 },
  chipText: { ...typography.bodyBold, color: colors.ink },
  chipTextActive: { color: colors.white },
});
