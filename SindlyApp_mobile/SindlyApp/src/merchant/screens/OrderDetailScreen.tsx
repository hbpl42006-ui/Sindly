import { RouteProp, useRoute } from "@react-navigation/native";
import React, { useState } from "react";
import { Alert, Linking, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { extractApiError } from "../../api/errors";
import { spacing } from "../../theme/colors";
import { updateOrderStatus } from "../api";
import { MerchantOrder, OrderStatus } from "../types";
import { Button, money, NEXT_ACTION_LABEL, s, StatusBadge } from "../ui";

export function MerchantOrderDetailScreen() {
  const route = useRoute<RouteProp<{ p: { order: MerchantOrder } }, "p">>();
  const [order, setOrder] = useState<MerchantOrder>(route.params.order);
  const [busy, setBusy] = useState<OrderStatus | null>(null);

  const apply = async (next: OrderStatus) => {
    setBusy(next);
    try {
      setOrder(await updateOrderStatus(order.id, next));
    } catch (e) {
      Alert.alert("Could not update", extractApiError(e));
    } finally {
      setBusy(null);
    }
  };

  const change = (next: OrderStatus) => {
    if (next === "cancelled") {
      Alert.alert("Cancel this order?", "This cannot be undone.", [
        { text: "Keep order", style: "cancel" },
        { text: "Cancel order", style: "destructive", onPress: () => apply(next) },
      ]);
    } else {
      apply(next);
    }
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <View style={s.card}>
        <View style={s.between}>
          <Text style={s.h3}>{order.order_number}</Text>
          <StatusBadge status={order.status} />
        </View>
        <Text style={[s.body, { marginTop: 6 }]}>{new Date(order.created_at).toLocaleString()}</Text>
        <Text style={[s.body, { marginTop: 2 }]}>
          {order.payment_method.toUpperCase()} · {order.payment_status}
        </Text>
      </View>

      <View style={s.card}>
        <Text style={[s.bold, { marginBottom: spacing.sm }]}>Items</Text>
        {order.items.map((i) => (
          <View key={i.id} style={[s.between, { marginBottom: 6 }]}>
            <Text style={[s.body, { flex: 1 }]}>
              {i.quantity} × {i.product_name_snapshot} ({i.variant_name_snapshot})
            </Text>
            <Text style={s.bold}>{money(i.line_total)}</Text>
          </View>
        ))}
        <View style={[s.between, { marginTop: spacing.sm }]}>
          <Text style={s.body}>Delivery fee</Text>
          <Text style={s.body}>{money(order.delivery_fee)}</Text>
        </View>
        <View style={[s.between, { marginTop: 4 }]}>
          <Text style={s.bold}>Total</Text>
          <Text style={s.bold}>{money(order.total_amount)}</Text>
        </View>
      </View>

      <View style={s.card}>
        <Text style={[s.bold, { marginBottom: 4 }]}>Deliver to</Text>
        <Text style={s.body}>
          {order.address_line_snapshot}
          {order.landmark_snapshot ? `, ${order.landmark_snapshot}` : ""}
        </Text>
        <Text style={s.body}>
          {order.city_snapshot} {order.pincode_snapshot}
        </Text>
        {order.notes ? <Text style={[s.body, { marginTop: 6 }]}>Note: {order.notes}</Text> : null}
        {order.customer_phone ? (
          <TouchableOpacity onPress={() => Linking.openURL(`tel:${order.customer_phone}`)} style={{ marginTop: 8 }}>
            <Text style={{ color: "#E85A00", fontWeight: "700" }}>📞 Call customer {order.customer_phone}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {order.allowed_next_statuses.length > 0 && (
        <View style={{ gap: 10 }}>
          {order.allowed_next_statuses.map((next) => (
            <Button
              key={next}
              title={NEXT_ACTION_LABEL[next]}
              variant={next === "cancelled" ? "danger" : "primary"}
              loading={busy === next}
              disabled={busy !== null}
              onPress={() => change(next)}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}
