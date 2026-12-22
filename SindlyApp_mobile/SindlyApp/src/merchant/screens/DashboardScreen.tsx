import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { extractApiError } from "../../api/errors";
import { ErrorView, LoadingView } from "../../components/StateView";
import { colors, spacing } from "../../theme/colors";
import { fetchDashboard } from "../api";
import { MerchantDashboard } from "../types";
import { money, s, StatusBadge } from "../ui";

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: "warn" }) {
  return (
    <View style={[s.card, { width: "48%", marginBottom: spacing.md, backgroundColor: tone === "warn" ? colors.warningSoft : colors.surface }]}>
      <Text style={s.body}>{label}</Text>
      <Text style={[s.h2, { marginTop: 4 }]}>{value}</Text>
    </View>
  );
}

export function DashboardScreen() {
  const nav = useNavigation<any>();
  const [data, setData] = useState<MerchantDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await fetchDashboard());
      setError(null);
    } catch (e) {
      setError(extractApiError(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (error && !data) return <ErrorView message={error} onRetry={load} />;
  if (!data) return <LoadingView />;

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.pad}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      <Text style={[s.h2, { marginBottom: spacing.lg }]}>{data.merchant_name}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
        <Stat label="Today's orders" value={data.today_orders_count} />
        <Stat label="Pending" value={data.pending_orders_count} tone={data.pending_orders_count ? "warn" : undefined} />
        <Stat label="Revenue" value={money(data.total_revenue)} />
        <Stat label="Low stock" value={data.low_stock_count} tone={data.low_stock_count ? "warn" : undefined} />
        <Stat label="Total orders" value={data.total_orders_count} />
        <Stat label="Products" value={data.product_count} />
      </View>

      <Text style={[s.h3, { marginVertical: spacing.md }]}>Recent orders</Text>
      {data.recent_orders.length === 0 && <Text style={s.body}>No orders yet.</Text>}
      {data.recent_orders.map((o) => (
        <TouchableOpacity
          key={o.id}
          style={s.card}
          onPress={() => nav.navigate("OrdersTab", { screen: "MerchantOrderDetail", params: { order: o } })}
        >
          <View style={s.between}>
            <Text style={s.bold}>{o.order_number}</Text>
            <StatusBadge status={o.status} />
          </View>
          <Text style={[s.body, { marginTop: 4 }]}>
            {o.total_quantity} items · {money(o.total_amount)} · {o.payment_method.toUpperCase()}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}
