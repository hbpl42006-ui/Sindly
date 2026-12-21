import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { InitialsAvatar } from "../components/InitialsAvatar";
import { QuantityStepper } from "../components/QuantityStepper";
import { EmptyView, ErrorView, LoadingView } from "../components/StateView";
import { useCart } from "../context/CartContext";
import { CartStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CartItem } from "../types";

type Props = NativeStackScreenProps<CartStackParamList, "CartHome">;

export function CartScreen({ navigation }: Props) {
  const { cart, loading, error, refresh, updateItem, removeItem, clear } = useCart();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [mutatingId, setMutatingId] = useState<number | null>(null);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const handleQuantityChange = async (item: CartItem, nextQuantity: number) => {
    if (nextQuantity < 1) {
      return handleRemove(item);
    }
    setMutatingId(item.id);
    try {
      await updateItem(item.id, nextQuantity);
    } catch {
      Alert.alert("Error", "Could not update quantity. Please try again.");
    } finally {
      setMutatingId(null);
    }
  };

  const handleRemove = async (item: CartItem) => {
    setMutatingId(item.id);
    try {
      await removeItem(item.id);
    } catch {
      Alert.alert("Error", "Could not remove this item. Please try again.");
    } finally {
      setMutatingId(null);
    }
  };

  const handleClear = () => {
    Alert.alert("Clear cart?", "This will remove all items from your cart.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: () => clear() },
    ]);
  };

  if (loading) return <LoadingView label="Loading your cart..." />;
  if (error) return <ErrorView message={error} onRetry={refresh} />;
  if (!cart || cart.items.length === 0) {
    return <EmptyView message="Your cart is empty. Go add something tasty!" />;
  }

  const lastIndex = cart.items.length - 1;

  return (
    <View style={styles.container}>
      <FlatList
        data={cart.items}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.groupHeader}>
            <View style={styles.storeIcon}>
              <Ionicons name="storefront" size={18} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.storeLabel}>Ordering from</Text>
              <Text style={styles.merchantName} numberOfLines={1}>{cart.merchant_name}</Text>
            </View>
            <TouchableOpacity style={styles.clearPill} onPress={handleClear}>
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.itemRow,
              index === lastIndex && styles.itemRowLast,
            ]}
          >
            <InitialsAvatar name={item.product_name} imageUrl={item.product_image_url} size={64} />
            <View style={styles.itemInfo}>
              <View style={styles.titleRow}>
                <Text style={styles.itemName} numberOfLines={2}>{item.product_name}</Text>
                <Text style={styles.lineTotal}>₹{item.line_total}</Text>
              </View>
              <Text style={styles.itemVariant}>
                {item.variant_name} · ₹{item.unit_price} each
              </Text>
              {!item.is_available && <Text style={styles.unavailable}>No longer available</Text>}
              {item.price_changed && <Text style={styles.priceChanged}>Price updated</Text>}
              <View style={styles.bottomRow}>
                <TouchableOpacity
                  onPress={() => handleRemove(item)}
                  disabled={mutatingId === item.id}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  style={styles.removeBtn}
                >
                  <Ionicons name="trash-outline" size={15} color={colors.danger} />
                  <Text style={styles.removeText}>Remove</Text>
                </TouchableOpacity>
                <QuantityStepper
                  quantity={item.quantity}
                  disabled={mutatingId === item.id}
                  onIncrement={() => handleQuantityChange(item, item.quantity + 1)}
                  onDecrement={() => handleQuantityChange(item, item.quantity - 1)}
                />
              </View>
            </View>
          </View>
        )}
      />

      {/* Floating bill summary */}
      <View style={[styles.summary, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <View style={styles.summaryLine}>
          <Text style={styles.summaryLabel}>Subtotal ({cart.total_quantity} items)</Text>
          <Text style={styles.summaryValue}>₹{cart.subtotal}</Text>
        </View>
        <View style={styles.summaryLine}>
          <Text style={styles.summaryLabel}>Delivery fee</Text>
          <Text style={styles.freeDelivery}>FREE</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryLine}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.summaryTotal}>₹{cart.subtotal}</Text>
        </View>
        <TouchableOpacity
          style={styles.checkoutButton}
          onPress={() => navigation.navigate("Checkout")}
          activeOpacity={0.9}
        >
          <Text style={styles.checkoutText}>Proceed to checkout</Text>
          <View style={styles.checkoutPrice}>
            <Text style={styles.checkoutText}>₹{cart.subtotal}</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.white} />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: spacing.lg, paddingBottom: spacing.xl },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  storeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  storeLabel: { ...typography.caption, color: colors.muted },
  merchantName: { ...typography.h3, color: colors.ink },
  clearPill: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.dangerSoft,
  },
  clearText: { ...typography.captionBold, color: colors.danger },
  itemRow: {
    flexDirection: "row",
    gap: spacing.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemRowLast: {
    borderBottomWidth: 0,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  itemInfo: { flex: 1 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  itemName: { ...typography.bodyBold, color: colors.ink, flex: 1 },
  itemVariant: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  unavailable: { ...typography.captionBold, color: colors.danger, marginTop: 2 },
  priceChanged: { ...typography.captionBold, color: colors.warning, marginTop: 2 },
  lineTotal: { ...typography.h3, color: colors.ink },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.sm,
  },
  removeBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  removeText: { ...typography.captionBold, color: colors.danger },
  summary: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
    ...shadow.floating,
  },
  summaryLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginVertical: 3 },
  summaryLabel: { ...typography.body, color: colors.inkSoft },
  summaryValue: { ...typography.bodyBold, color: colors.ink },
  freeDelivery: { ...typography.bodyBold, color: colors.success },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  totalLabel: { ...typography.h3, color: colors.ink },
  summaryTotal: { ...typography.h2, color: colors.ink },
  checkoutButton: {
    minHeight: 54,
    backgroundColor: colors.primary,
    borderRadius: radius.card,
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  checkoutPrice: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  checkoutText: { ...typography.h3, color: colors.white },
});
