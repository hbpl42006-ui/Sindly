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
import { CartItem } from "../types";

type Props = NativeStackScreenProps<CartStackParamList, "CartHome">;

export function CartScreen({ navigation }: Props) {
  const { cart, loading, error, refresh, updateItem, removeItem, clear } = useCart();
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

  return (
    <View style={styles.container}>
      <FlatList
        data={cart.items}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.storeBanner}>
            <View>
              <Text style={styles.storeLabel}>Ordering from</Text>
              <Text style={styles.merchantName}>{cart.merchant_name}</Text>
            </View>
            <TouchableOpacity style={styles.clearPill} onPress={handleClear}>
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <View style={styles.thumbWrap}>
              <InitialsAvatar
                name={item.product_name}
                imageUrl={item.product_image_url}
                size={64}
              />
            </View>
            <View style={styles.itemInfo}>
              <View style={styles.titleRow}>
                <Text style={styles.itemName} numberOfLines={2}>
                  {item.product_name}
                </Text>
                <TouchableOpacity
                  onPress={() => handleRemove(item)}
                  disabled={mutatingId === item.id}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.removeIcon}>✕</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.itemVariant}>{item.variant_name}</Text>
              {!item.is_available && (
                <Text style={styles.unavailable}>No longer available</Text>
              )}
              {item.price_changed && (
                <Text style={styles.priceChanged}>Price updated</Text>
              )}
              <View style={styles.bottomRow}>
                <View>
                  <Text style={styles.itemPrice}>₹{item.unit_price} each</Text>
                  <Text style={styles.lineTotal}>₹{item.line_total}</Text>
                </View>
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

      {/* Highlighted summary card */}
      <View style={styles.summary}>
        <View style={styles.summaryLine}>
          <Text style={styles.summaryLabel}>
            Subtotal ({cart.total_quantity} qty)
          </Text>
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
          <Text style={styles.checkoutText}>
            Proceed to Checkout · ₹{cart.subtotal}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: spacing.lg, paddingBottom: spacing.xl },
  storeBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.headerDark,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  storeLabel: {
    ...typography.caption,
    color: "#E8D7CE",
  },
  merchantName: {
    ...typography.h2,
    color: "#FFFFFF",
    marginTop: 2,
  },
  clearPill: {
    backgroundColor: colors.headerMid,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  clearText: {
    ...typography.caption,
    color: colors.primaryLight,
    fontWeight: "700",
  },
  itemCard: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.md,
    ...shadow.card,
  },
  thumbWrap: {
    backgroundColor: colors.creamDeep,
    borderRadius: radius.md,
    padding: spacing.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  itemInfo: { flex: 1 },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  itemName: { ...typography.bodyBold, color: colors.ink, flex: 1 },
  removeIcon: {
    fontSize: 15,
    color: colors.muted,
    paddingHorizontal: 4,
  },
  itemVariant: {
    ...typography.caption,
    color: colors.muted,
    marginTop: 2,
  },
  unavailable: {
    ...typography.caption,
    color: colors.danger,
    marginTop: 2,
    fontWeight: "600",
  },
  priceChanged: {
    ...typography.caption,
    color: colors.warning,
    marginTop: 2,
    fontWeight: "600",
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: spacing.sm,
  },
  itemPrice: { ...typography.caption, color: colors.inkSoft },
  lineTotal: { ...typography.h3, color: colors.ink },
  summary: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    ...shadow.floating,
  },
  summaryLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 3,
  },
  summaryLabel: { ...typography.body, color: colors.inkSoft },
  summaryValue: { ...typography.bodyBold, color: colors.ink },
  freeDelivery: {
    ...typography.bodyBold,
    color: colors.success,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  totalLabel: { ...typography.h3, color: colors.ink },
  summaryTotal: { ...typography.h2, color: colors.ink },
  checkoutButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md + 2,
    borderRadius: radius.pill,
    alignItems: "center",
    marginTop: spacing.md,
  },
  checkoutText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },
});
