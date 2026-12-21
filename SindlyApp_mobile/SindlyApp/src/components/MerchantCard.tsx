import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { Merchant } from "../types";
import { InitialsAvatar } from "./InitialsAvatar";

export function MerchantCard({
  merchant,
  onPress,
}: {
  merchant: Merchant;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <InitialsAvatar
        name={merchant.name}
        imageUrl={merchant.image_url}
        size={56}
      />
      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {merchant.name}
          </Text>
          <View style={styles.ratingPill}>
            <Text style={styles.ratingText}>★ 4.6</Text>
          </View>
        </View>
        <Text style={styles.desc} numberOfLines={1}>
          {merchant.description || "Local essentials delivered fast"}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.metaBadge}>
            📍 {merchant.zone_name || "Nearby"}
          </Text>
          <Text style={styles.metaTime}>⚡ 20–30 min</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
    ...shadow.card,
  },
  info: { flex: 1 },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  name: { ...typography.h3, color: colors.ink, flex: 1 },
  ratingPill: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  ratingText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.success,
  },
  desc: {
    ...typography.caption,
    color: colors.inkSoft,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: 6,
  },
  metaBadge: {
    ...typography.caption,
    color: colors.inkSoft,
    fontWeight: "600",
  },
  metaTime: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: "600",
  },
});
