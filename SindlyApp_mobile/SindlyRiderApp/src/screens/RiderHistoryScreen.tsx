import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { fetchRiderHistory } from "../api/rider";
import { colors, radius, spacing, typography } from "../theme/colors";
import { DeliveryAssignment } from "../types";

export function RiderHistoryScreen() {
  const [items, setItems] = useState<DeliveryAssignment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchRiderHistory();
      setItems(data);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <FlatList
      data={items}
      keyExtractor={(i) => String(i.id)}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
        />
      }
      contentContainerStyle={styles.container}
      ListEmptyComponent={
        <Text style={styles.empty}>No completed deliveries yet.</Text>
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.orderNum}>{item.order_number}</Text>
            <Text style={styles.done}>DELIVERED</Text>
          </View>
          <Text style={styles.meta}>{item.merchant_name}</Text>
          <Text style={styles.meta}>{item.customer_address}</Text>
          <Text style={styles.total}>
            You earned ₹{item.rider_earning}{item.distance_km != null ? ` · ${item.distance_km} km` : ""} · Order ₹{item.total_amount} {item.payment_method.toUpperCase()}
          </Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  empty: { ...typography.body, color: colors.muted, textAlign: "center", marginTop: 40 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  orderNum: { ...typography.bodyBold, color: colors.ink },
  done: { ...typography.caption, fontWeight: "700", color: colors.success },
  meta: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  total: { ...typography.bodyBold, color: colors.ink, marginTop: spacing.xs },
});
