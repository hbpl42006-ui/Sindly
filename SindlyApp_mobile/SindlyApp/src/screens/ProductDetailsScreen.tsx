import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { fetchProductDetail } from "../api/catalog";
import { InitialsAvatar } from "../components/InitialsAvatar";
import { QuantityStepper } from "../components/QuantityStepper";
import { ErrorView, LoadingView } from "../components/StateView";
import { useCart } from "../context/CartContext";
import { HomeStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { ProductDetail, ProductVariant } from "../types";

type Props = NativeStackScreenProps<HomeStackParamList, "ProductDetails">;

export function ProductDetailsScreen({ route, navigation }: Props) {
  const { productId } = route.params;
  const { addItem, confirmReplaceStore } = useCart();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [state, setState] = useState<"loading" | "success" | "error">("loading");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;
    fetchProductDetail(productId)
      .then((data) => {
        if (!active) return;
        setProduct(data);
        const firstPurchasable =
          data.variants.find((v) => v.is_active) ?? data.variants[0];
        setSelectedVariant(firstPurchasable ?? null);
        setState("success");
      })
      .catch(() => active && setState("error"));
    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    if (product) {
      navigation.setOptions({ title: product.name });
    }
  }, [product, navigation]);

  if (state === "loading") return <LoadingView label="Loading product..." />;
  if (state === "error" || !product) {
    return <ErrorView message="Couldn't load this product." />;
  }

  const variantOutOfStock = selectedVariant ? !selectedVariant.in_stock : true;
  const maxQuantity = selectedVariant?.quantity_available ?? 1;
  const linePrice = selectedVariant
    ? (Number(selectedVariant.price) * quantity).toFixed(2)
    : "0.00";

  const handleAddToCart = async () => {
    if (!selectedVariant) return;
    setAdding(true);
    try {
      const result = await addItem(selectedVariant.id, quantity);
      if (!result.ok && result.conflict) {
        const { conflict } = result;
        Alert.alert(
          "Different store selected",
          `Your cart has items from another store. ${conflict.message}. Clear your cart and add this item instead?`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Clear Cart & Add",
              style: "destructive",
              onPress: async () => {
                try {
                  await confirmReplaceStore(selectedVariant.id, quantity);
                  Alert.alert(
                    "Added to cart",
                    `${product.name} added from ${product.merchant_name}.`
                  );
                } catch {
                  Alert.alert("Error", "Could not switch stores. Please try again.");
                }
              },
            },
          ]
        );
      } else if (result.ok) {
        Alert.alert("Added to cart", `${product.name} added to your cart.`);
      } else {
        Alert.alert("Error", "Could not add this item. Please try again.");
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Large warm hero image showcase */}
        <View style={styles.heroWrap}>
          <InitialsAvatar
            name={product.name}
            imageUrl={product.image_url}
            size={150}
          />
          <View style={styles.heroRating}>
            <Text style={styles.heroRatingText}>★ 4.5</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.merchantBadge}>
            <Text style={styles.merchantBadgeText}>🏪 {product.merchant_name}</Text>
          </View>

          <Text style={styles.name}>{product.name}</Text>

          {selectedVariant && (
            <Text style={styles.bigPrice}>₹{selectedVariant.price}</Text>
          )}

          {!!product.description && (
            <Text style={styles.description}>{product.description}</Text>
          )}
        </View>

        <Text style={styles.sectionTitle}>Choose an Option</Text>
        <View style={styles.variantList}>
          {product.variants.map((variant) => {
            const active = selectedVariant?.id === variant.id;
            const disabled = !variant.is_active || !variant.in_stock;
            return (
              <TouchableOpacity
                key={variant.id}
                disabled={disabled}
                activeOpacity={0.85}
                style={[
                  styles.variantCard,
                  active && styles.variantCardActive,
                  disabled && styles.variantCardDisabled,
                ]}
                onPress={() => {
                  setSelectedVariant(variant);
                  setQuantity(1);
                }}
              >
                <View style={styles.variantLeft}>
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active && <View style={styles.radioInner} />}
                  </View>
                  <View>
                    <Text
                      style={[
                        styles.variantLabel,
                        active && styles.variantLabelActive,
                      ]}
                    >
                      {variant.name}
                    </Text>
                    {disabled ? (
                      <Text style={styles.outOfStock}>Out of stock</Text>
                    ) : (
                      <Text style={styles.stockOk}>
                        In stock ({variant.quantity_available} left)
                      </Text>
                    )}
                  </View>
                </View>
                <Text
                  style={[
                    styles.variantPrice,
                    active && styles.variantLabelActive,
                  ]}
                >
                  ₹{variant.price}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Prominent sticky Add to Cart bar */}
      <View style={styles.footer}>
        <View style={styles.stepperWrap}>
          <QuantityStepper
            quantity={quantity}
            onDecrement={() => setQuantity((q) => Math.max(1, q - 1))}
            onIncrement={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
            disabled={variantOutOfStock}
          />
        </View>
        <TouchableOpacity
          style={[
            styles.addButton,
            (variantOutOfStock || adding) && styles.addButtonDisabled,
          ]}
          disabled={variantOutOfStock || adding || !selectedVariant}
          onPress={handleAddToCart}
          activeOpacity={0.9}
        >
          <Text style={styles.addButtonText}>
            {variantOutOfStock
              ? "Out of Stock"
              : adding
              ? "Adding..."
              : `Add to Cart · ₹${linePrice}`}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxl },
  heroWrap: {
    backgroundColor: colors.creamDeep,
    borderRadius: radius.xl,
    paddingVertical: spacing.xxl,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    position: "relative",
  },
  heroRating: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    ...shadow.card,
  },
  heroRatingText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.headerDark,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  merchantBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    marginBottom: spacing.sm,
  },
  merchantBadgeText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  name: { ...typography.h1, color: colors.ink },
  bigPrice: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.primary,
    marginTop: spacing.xs,
  },
  description: {
    ...typography.body,
    color: colors.inkSoft,
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  variantList: { gap: spacing.sm },
  variantCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    ...shadow.card,
  },
  variantCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  variantCardDisabled: { opacity: 0.45 },
  variantLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: { borderColor: colors.primary },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  variantLabel: { ...typography.bodyBold, color: colors.ink },
  variantLabelActive: { color: colors.headerDark },
  variantPrice: { ...typography.h3, color: colors.ink },
  stockOk: { ...typography.caption, color: colors.success, marginTop: 2 },
  outOfStock: { ...typography.caption, color: colors.danger, marginTop: 2 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.md,
    ...shadow.floating,
  },
  stepperWrap: {
    backgroundColor: colors.creamDeep,
    borderRadius: radius.md,
    padding: 2,
  },
  addButton: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md + 2,
    borderRadius: radius.pill,
    alignItems: "center",
  },
  addButtonDisabled: { backgroundColor: colors.muted },
  addButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },
});
