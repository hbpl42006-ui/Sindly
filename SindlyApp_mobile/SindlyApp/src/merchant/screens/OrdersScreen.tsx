import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useRef, useState } from "react";
import { FlatList, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { extractApiError } from "../../api/errors";
import { ErrorView, LoadingView } from "../../components/StateView";
import { colors, radius, spacing } from "../../theme/colors";
import { fetchOrders } from "../api";
import { MerchantOrder } from "../types";
import { money, s, StatusBadge, STATUS_LABEL } from "../ui";

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  ...(["placed", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"] as const).map((v) => ({
    value: v,
    label: STATUS_LABEL[v],
  })),
];

export function OrdersScreen() {
  const nav = useNavigation<any>();
  const [filter, setFilter] = useState("");
  const [orders, setOrders] = useState<MerchantOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const filterRef = useRef(filter);
  filterRef.current = filter;

  const load = useCallback(async (f?: string) => {
    try {
      setOrders(await fetchOrders((f ?? filterRef.current) || undefined));
      setError(null);
    } catch (e) {
      setError(extractApiError(e));
    }
  }, []);

  // Load on focus and poll every 30s while the tab is visible so new orders show up.
  useFocusEffect(
    useCallback(() => {
      load();
      const t = setInterval(() => load(), 30000);
      return () => clearInterval(t);
    }, [load])
  );

  const pick = (v: string) => {
    setFilter(v);
    setOrders(null);
    load(v);
  };

  return (
    <View style={s.screen}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: spacing.md, gap: 8 }}>
          {FILTERS.map((f) => (
            <TouchableOpacity
              key={f.value || "all"}
              onPress={() => pick(f.value)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: radius.pill,
                backgroundColor: filter === f.value ? colors.primary : colors.surface,
                borderWidth: 1,
                borderColor: filter === f.value ? colors.primary : colors.border,
              }}
            >
              <Text style={{ color: filter === f.value ? colors.white : colors.ink, fontWeight: "600" }}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      {error && !orders ? (
        <ErrorView message={error} onRetry={() => load()} />
      ) : !orders ? (
        <LoadingView />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => String(o.id)}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: 0 }}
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
          ListEmptyComponent={<Text style={s.empty}>No orders here yet.</Text>}
          renderItem={({ item: o }) => (
            <TouchableOpacity style={s.card} onPress={() => nav.navigate("MerchantOrderDetail", { order: o })}>
              <View style={s.between}>
                <Text style={s.bold}>{o.order_number}</Text>
                <StatusBadge status={o.status} />
              </View>
              <Text style={[s.body, { marginTop: 4 }]}>
                {o.total_quantity} items · {money(o.total_amount)} · {o.payment_method.toUpperCase()}
              </Text>
              <Text style={[s.body, { marginTop: 2 }]}>{new Date(o.created_at).toLocaleString()}</Text>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}
