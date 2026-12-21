import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { ProductListItem } from "../types";
import { InitialsAvatar } from "./InitialsAvatar";

export function ProductCard({
  product,
  onPress,
}: {
  product: ProductListItem;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.imageArea}>
        <InitialsAvatar
          name={product.name}
          imageUrl={product.image_url}
          size={88}
        />
        <View style={styles.ratingBadge}>
          <Text style={styles.ratingText}>★ 4.5</Text>
        </View>
        {product.starting_price && (
          <View style={styles.priceBadge}>
            <Text style={styles.priceBadgeText}>₹{product.starting_price}</Text>
          </View>
        )}
      </View>

      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={styles.merchant} numberOfLines={1}>
          {product.merchant_name}
        </Text>
        <View style={styles.footerRow}>
          <Text style={styles.priceLabel}>
            {product.starting_price ? `From ₹${product.starting_price}` : "View options"}
          </Text>
          <View style={styles.addPill}>
            <Text style={styles.addPillText}>+</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    marginHorizontal: spacing.xs,
    overflow: "hidden",
    ...shadow.card,
  },
  imageArea: {
    backgroundColor: colors.creamDeep,
    paddingVertical: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  ratingBadge: {
    position: "absolute",
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ratingText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.headerDark,
  },
  priceBadge: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: colors.headerDark,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  priceBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  body: {
    padding: spacing.md,
  },
  name: {
    ...typography.bodyBold,
    color: colors.ink,
    minHeight: 36,
  },
  merchant: {
    ...typography.caption,
    color: colors.muted,
    marginTop: 2,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.sm,
  },
  priceLabel: {
    ...typography.bodyBold,
    color: colors.primaryDark,
    fontSize: 13,
  },
  addPill: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  addPillText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
    lineHeight: 18,
  },
});
