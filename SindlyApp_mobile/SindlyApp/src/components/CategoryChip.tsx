import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";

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

export function CategoryChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[styles.chip, active && styles.chipActive]}
    >
      <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
        <Text style={styles.icon}>{getCategoryEmoji(label)}</Text>
      </View>
      <Text style={[styles.text, active && styles.textActive]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 6,
    paddingRight: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
    gap: 6,
    ...shadow.card,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.creamDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: {
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  icon: {
    fontSize: 14,
  },
  text: {
    ...typography.bodyBold,
    color: colors.ink,
    fontSize: 13,
  },
  textActive: {
    color: "#FFFFFF",
  },
});
