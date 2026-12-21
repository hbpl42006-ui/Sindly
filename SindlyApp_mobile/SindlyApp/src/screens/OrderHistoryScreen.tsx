import { useFocusEffect } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { extractApiError } from "../api/errors";
import { fetchOrders } from "../api/orders";
import { EmptyView, ErrorView, LoadingView } from "../components/StateView";
import { AccountStackParamList } from "../navigation/types";
import { colors, radius, spacing, typography } from "../theme/colors";
import { OrderStatus, OrderSummary } from "../types";

type Props = NativeStackScreenProps<AccountStackParamList, "Orders">;

const STATUS_COLOR: Record<OrderStatus, string> = {
  payment_pending: colors.primary,
  placed: colors.primary,
  confirmed: colors.primaryDark,
  preparing: colors.warning,
  ready: colors.warning,
  out_for_delivery: colors.primary,
  delivered: colors.success,
  cancelled: colors.danger,
};

export function OrderHistoryScreen({ navigation }: Props) {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchOrders();
      setOrders(data);
    } catch (e) {
      setError(extractApiError(e, "Could not load your orders."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) return <LoadingView label="Loading orders..." />;
  if (error) return <ErrorView message={error} onRetry={load} />;

  return (
    <FlatList
      data={orders}
      keyExtractor={(item) => String(item.id)}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
        />
      }
      contentContainerStyle={
        orders.length === 0 ? styles.emptyContainer : styles.listContent
      }
      ListEmptyComponent={
        <EmptyView message="You haven't placed any orders yet." />
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          onPress={() =>
            navigation.navigate("OrderDetail", { orderId: item.id })
          }
        >
          <View style={styles.header}>
            <Text style={styles.orderNumber}>{item.order_number}</Text>
            <View
              style={[
                styles.badge,
                { backgroundColor: `${STATUS_COLOR[item.status]}1A` },
              ]}
            >
              <Text
                style={[styles.badgeText, { color: STATUS_COLOR[item.status] }]}
              >
                {item.status.replace(/_/g, " ").toUpperCase()}
              </Text>
            </View>
          </View>
          <Text style={styles.merchant}>{item.merchant_name_snapshot}</Text>
          <View style={styles.footer}>
            <Text style={styles.meta}>
              {item.total_quantity} item(s) ·{" "}
              {item.payment_method.toUpperCase()}
            </Text>
            <Text style={styles.total}>₹{item.total_amount}</Text>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  listContent: { padding: spacing.lg, backgroundColor: colors.background },
  emptyContainer: { flexGrow: 1, justifyContent: "center" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderNumber: { ...typography.bodyBold, color: colors.ink },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  badgeText: { fontSize: 10, fontWeight: "700" },
  merchant: {
    ...typography.h3,
    color: colors.ink,
    marginTop: spacing.xs,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.sm,
  },
  meta: { ...typography.caption, color: colors.inkSoft },
  total: { ...typography.h3, color: colors.ink },
});
