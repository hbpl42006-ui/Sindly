import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { Merchant } from "../types";
import { InitialsAvatar } from "./InitialsAvatar";
import { PressableScale } from "./PressableScale";

export function MerchantCard({
  merchant,
  onPress,
  variant = "row",
}: {
  merchant: Merchant;
  onPress: () => void;
  /** "carousel" = tall horizontal-scroll card (Home); "row" = list row (Search). */
  variant?: "row" | "carousel";
}) {
  const rating = (
    <View style={styles.rating}>
      <Ionicons name="star" size={12} color={colors.rating} />
      <Text style={styles.ratingText}>4.6</Text>
    </View>
  );

  if (variant === "carousel") {
    return (
      <PressableScale onPress={onPress} style={styles.cCard}>
        <View style={styles.cBanner}>
          <View style={styles.cLogo}>
            <InitialsAvatar name={merchant.name} imageUrl={merchant.image_url} size={52} />
          </View>
          <View style={styles.etaPill}>
            <Ionicons name="flash" size={11} color={colors.primary} />
            <Text style={styles.etaText}>20–30 min</Text>
          </View>
        </View>
        <View style={styles.cBody}>
          <View style={styles.titleRow}>
            <Text style={styles.name} numberOfLines={1}>{merchant.name}</Text>
            {rating}
          </View>
          <Text style={styles.desc} numberOfLines={1}>
            {merchant.description || "Local essentials delivered fast"}
          </Text>
          <View style={styles.zoneRow}>
            <Ionicons name="location-outline" size={13} color={colors.muted} />
            <Text style={styles.zone} numberOfLines={1}>{merchant.zone_name || "Nearby"}</Text>
          </View>
        </View>
      </PressableScale>
    );
  }

  return (
    <PressableScale onPress={onPress} style={styles.card}>
      <InitialsAvatar name={merchant.name} imageUrl={merchant.image_url} size={56} />
      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>{merchant.name}</Text>
          {rating}
        </View>
        <Text style={styles.desc} numberOfLines={1}>
          {merchant.description || "Local essentials delivered fast"}
        </Text>
        <View style={styles.zoneRow}>
          <Ionicons name="location-outline" size={13} color={colors.muted} />
          <Text style={styles.zone}>{merchant.zone_name || "Nearby"}</Text>
          <Ionicons name="flash" size={12} color={colors.primary} />
          <Text style={styles.eta}>20–30 min</Text>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
    ...shadow.card,
  },
  info: { flex: 1 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  name: { ...typography.h3, color: colors.ink, flex: 1 },
  rating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.successSoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  ratingText: { ...typography.captionBold, color: colors.success },
  desc: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  zoneRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  zone: { ...typography.caption, color: colors.muted, flexShrink: 1, marginRight: spacing.sm },
  eta: { ...typography.captionBold, color: colors.primaryDark },

  cCard: {
    width: 250,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    marginRight: spacing.md,
    marginBottom: spacing.xs,
    ...shadow.raised,
  },
  cBanner: {
    height: 96,
    backgroundColor: colors.primarySoft,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  cLogo: {
    position: "absolute",
    left: spacing.md,
    top: spacing.md,
    padding: 3,
    backgroundColor: colors.surface,
    borderRadius: radius.thumb + 3,
    ...shadow.card,
  },
  etaPill: {
    position: "absolute",
    right: spacing.md,
    top: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.surface,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
    ...shadow.card,
  },
  etaText: { ...typography.captionBold, color: colors.ink },
  cBody: { padding: spacing.md },
});
