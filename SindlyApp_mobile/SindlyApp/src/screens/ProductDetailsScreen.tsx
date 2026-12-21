import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { fetchProductDetail } from "../api/catalog";
import { InitialsAvatar } from "../components/InitialsAvatar";
import { QuantityStepper } from "../components/QuantityStepper";
import { ErrorView, LoadingView } from "../components/StateView";
import { useCart } from "../context/CartContext";
import { HomeStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ProductDetail, ProductVariant } from "../types";

type Props = NativeStackScreenProps<HomeStackParamList, "ProductDetails">;

export function ProductDetailsScreen({ route, navigation }: Props) {
  const { productId } = route.params;
  const { addItem, confirmReplaceStore } = useCart();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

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
      navigation.setOptions({ title: product.name, headerShown: false });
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

  const heroH = Math.round(height * 0.4);

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Full-bleed image area */}
        <View style={[styles.heroWrap, { height: heroH, paddingTop: insets.top }]}>
          <InitialsAvatar name={product.name} imageUrl={product.image_url} size={160} />
        </View>

        {/* Content card slides up over the image */}
        <View style={styles.sheet}>
          <View style={styles.merchantRow}>
            <View style={styles.merchantBadge}>
              <Ionicons name="storefront-outline" size={13} color={colors.primaryDark} />
              <Text style={styles.merchantBadgeText}>{product.merchant_name}</Text>
            </View>
            <View style={styles.ratingPill}>
              <Ionicons name="star" size={12} color={colors.rating} />
              <Text style={styles.ratingText}>4.5</Text>
            </View>
          </View>

          <Text style={styles.name}>{product.name}</Text>
          {selectedVariant && <Text style={styles.bigPrice}>₹{selectedVariant.price}</Text>}
          {!!product.description && <Text style={styles.description}>{product.description}</Text>}

          <Text style={styles.sectionTitle}>Choose an option</Text>
          <View style={styles.variantWrap}>
            {product.variants.map((variant) => {
              const active = selectedVariant?.id === variant.id;
              const disabled = !variant.is_active || !variant.in_stock;
              return (
                <TouchableOpacity
                  key={variant.id}
                  disabled={disabled}
                  activeOpacity={0.85}
                  style={[
                    styles.variantPill,
                    active && styles.variantPillActive,
                    disabled && styles.variantPillDisabled,
                  ]}
                  onPress={() => {
                    setSelectedVariant(variant);
                    setQuantity(1);
                  }}
                >
                  <Text style={[styles.variantLabel, active && styles.variantLabelActive]}>
                    {variant.name}
                  </Text>
                  <Text style={[styles.variantSub, active && styles.variantSubActive]}>
                    {disabled ? "Out of stock" : `₹${variant.price}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {selectedVariant && (
            <View style={styles.stockRow}>
              <Ionicons
                name={variantOutOfStock ? "close-circle" : "checkmark-circle"}
                size={16}
                color={variantOutOfStock ? colors.danger : colors.success}
              />
              <Text style={variantOutOfStock ? styles.outOfStock : styles.stockOk}>
                {variantOutOfStock
                  ? "Out of stock"
                  : `In stock · ${selectedVariant.quantity_available} left`}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Floating back button */}
      <TouchableOpacity
        style={[styles.backBtn, { top: insets.top + spacing.sm }]}
        onPress={() => navigation.goBack()}
        activeOpacity={0.8}
        accessibilityLabel="Go back"
      >
        <Ionicons name="chevron-back" size={22} color={colors.ink} />
      </TouchableOpacity>

      {/* Sticky bottom bar */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <QuantityStepper
          quantity={quantity}
          onDecrement={() => setQuantity((q) => Math.max(1, q - 1))}
          onIncrement={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
          disabled={variantOutOfStock}
        />
        <TouchableOpacity
          style={[styles.addButton, (variantOutOfStock || adding) && styles.addButtonDisabled]}
          disabled={variantOutOfStock || adding || !selectedVariant}
          onPress={handleAddToCart}
          activeOpacity={0.9}
        >
          <Text style={styles.addButtonText}>
            {variantOutOfStock ? "Out of stock" : adding ? "Adding..." : "Add to cart"}
          </Text>
          {!variantOutOfStock && !adding && <Text style={styles.addButtonPrice}>₹{linePrice}</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingBottom: spacing.xl },
  heroWrap: {
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    marginTop: -spacing.xl - 4,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl + 4,
    borderTopRightRadius: radius.xl + 4,
    padding: spacing.gutter,
    paddingTop: spacing.xl,
    minHeight: 300,
  },
  backBtn: {
    position: "absolute",
    left: spacing.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.glass,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  merchantRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  merchantBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  merchantBadgeText: { ...typography.captionBold, color: colors.primaryDark },
  ratingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.warningSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  ratingText: { ...typography.captionBold, color: colors.ink },
  name: { ...typography.h1, color: colors.ink, marginTop: spacing.md },
  bigPrice: { ...typography.h1, color: colors.primary, marginTop: spacing.xs },
  description: { ...typography.body, color: colors.inkSoft, marginTop: spacing.sm },
  sectionTitle: { ...typography.h3, color: colors.ink, marginTop: spacing.xl, marginBottom: spacing.md },
  variantWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  variantPill: {
    minHeight: 48,
    minWidth: 88,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  variantPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  variantPillDisabled: { opacity: 0.45 },
  variantLabel: { ...typography.bodyBold, color: colors.ink },
  variantLabelActive: { color: colors.white },
  variantSub: { ...typography.caption, color: colors.inkSoft },
  variantSubActive: { color: "rgba(255,255,255,0.9)" },
  stockRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.lg },
  stockOk: { ...typography.captionBold, color: colors.success },
  outOfStock: { ...typography.captionBold, color: colors.danger },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    backgroundColor: colors.surface,
    gap: spacing.md,
    ...shadow.floating,
  },
  addButton: {
    flex: 1,
    minHeight: 52,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.card,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  addButtonDisabled: { backgroundColor: colors.muted, justifyContent: "center" },
  addButtonText: { ...typography.h3, color: colors.white },
  addButtonPrice: { ...typography.h3, color: colors.white },
});
