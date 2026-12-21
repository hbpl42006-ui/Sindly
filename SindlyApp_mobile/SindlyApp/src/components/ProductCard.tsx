import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { ProductListItem } from "../types";
import { InitialsAvatar } from "./InitialsAvatar";
import { PressableScale } from "./PressableScale";

export function ProductCard({
  product,
  onPress,
}: {
  product: ProductListItem;
  onPress: () => void;
}) {
  return (
    <PressableScale onPress={onPress} style={styles.card}>
      <View style={styles.imageArea}>
        <InitialsAvatar name={product.name} imageUrl={product.image_url} size={96} />
        <View style={styles.ratingBadge}>
          <Ionicons name="star" size={10} color={colors.rating} />
          <Text style={styles.ratingText}>4.5</Text>
        </View>
      </View>
      {/* Floating add button overlapping the image edge */}
      <View style={styles.addBtn}>
        <Ionicons name="add" size={22} color={colors.white} />
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>{product.name}</Text>
        <Text style={styles.merchant} numberOfLines={1}>{product.merchant_name}</Text>
        <Text style={styles.price}>
          {product.starting_price ? `₹${product.starting_price}` : "View options"}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    marginBottom: spacing.lg,
    marginHorizontal: spacing.xs,
    ...shadow.card,
  },
  imageArea: {
    height: 140,
    backgroundColor: colors.primarySoft,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    alignItems: "center",
    justifyContent: "center",
  },
  ratingBadge: {
    position: "absolute",
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.surface,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  ratingText: { ...typography.captionBold, color: colors.ink },
  addBtn: {
    position: "absolute",
    right: spacing.md,
    top: 140 - 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.surface,
    ...shadow.raised,
  },
  body: { padding: spacing.md, paddingTop: spacing.md },
  name: { ...typography.bodyBold, color: colors.ink, paddingRight: 28 },
  merchant: { ...typography.caption, color: colors.muted, marginTop: 2 },
  price: { ...typography.h3, color: colors.ink, marginTop: spacing.sm },
});
