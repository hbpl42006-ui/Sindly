import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { Alert, FlatList, Image, RefreshControl, Text, TouchableOpacity, View } from "react-native";
import { extractApiError } from "../../api/errors";
import { ErrorView, LoadingView } from "../../components/StateView";
import { colors, radius, spacing } from "../../theme/colors";
import { fetchProducts, updateInventory } from "../api";
import { MerchantProduct } from "../types";
import { s } from "../ui";

export function ProductsScreen() {
  const nav = useNavigation<any>();
  const [products, setProducts] = useState<MerchantProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setProducts(await fetchProducts());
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

  const setStock = async (variantId: number, qty: number, inStock: boolean) => {
    const q = Math.max(0, qty);
    const prev = products;
    setProducts((list) =>
      (list ?? []).map((p) => ({
        ...p,
        variants: p.variants.map((v) =>
          v.id === variantId ? { ...v, quantity_available: q, is_in_stock: inStock } : v
        ),
      }))
    );
    try {
      await updateInventory(variantId, { quantity_available: q, is_in_stock: inStock });
    } catch (e) {
      setProducts(prev);
      Alert.alert("Could not update stock", extractApiError(e));
    }
  };

  if (error && !products) return <ErrorView message={error} onRetry={load} />;
  if (!products) return <LoadingView />;

  return (
    <View style={s.screen}>
      <FlatList
        data={products}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100 }}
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
        ListEmptyComponent={<Text style={s.empty}>No products yet. Tap "+ Add product" to create one.</Text>}
        renderItem={({ item: p }) => (
          <View style={s.card}>
            <View style={[s.between, { alignItems: "flex-start" }]}>
              <View style={[s.row, { flex: 1 }]}>
                <View
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: radius.thumb,
                    backgroundColor: colors.skeleton,
                    overflow: "hidden",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: spacing.md,
                  }}
                >
                  {p.image_url ? (
                    <Image source={{ uri: p.image_url }} style={{ width: 60, height: 60 }} />
                  ) : (
                    <Text style={{ fontSize: 10, color: colors.muted }}>No image</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.bold} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={s.body}>
                    {p.category_name || "Uncategorized"} · {p.is_active ? "Active" : "Inactive"}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => nav.navigate("MerchantProductForm", { product: p })}>
                <Text style={{ color: colors.primary, fontWeight: "700" }}>Edit</Text>
              </TouchableOpacity>
            </View>

            {p.variants.map((v) => (
              <View key={v.id} style={[s.between, { marginTop: spacing.md, flexWrap: "wrap", gap: 8 }]}>
                <Text style={[s.body, { flex: 1, minWidth: 110 }]}>
                  {v.name} · ₹{v.price}
                </Text>
                <View style={s.row}>
                  <TouchableOpacity
                    onPress={() => setStock(v.id, v.quantity_available - 1, v.is_in_stock)}
                    style={stepBtn}
                  >
                    <Text style={stepTxt}>−</Text>
                  </TouchableOpacity>
                  <Text style={{ width: 40, textAlign: "center", fontWeight: "700", color: colors.ink }}>
                    {v.quantity_available}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setStock(v.id, v.quantity_available + 1, v.is_in_stock)}
                    style={stepBtn}
                  >
                    <Text style={stepTxt}>+</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setStock(v.id, v.quantity_available, !v.is_in_stock)}
                    style={{
                      marginLeft: 10,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: radius.pill,
                      backgroundColor: v.is_in_stock ? colors.successSoft : colors.dangerSoft,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: v.is_in_stock ? colors.success : colors.danger }}>
                      {v.is_in_stock ? "In stock" : "Out"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      />
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => nav.navigate("MerchantProductForm", {})}
        style={{
          position: "absolute",
          right: spacing.lg,
          bottom: spacing.lg,
          backgroundColor: colors.primary,
          paddingHorizontal: 20,
          height: 52,
          borderRadius: radius.pill,
          justifyContent: "center",
          elevation: 6,
        }}
      >
        <Text style={{ color: colors.white, fontWeight: "800", fontSize: 15 }}>+ Add product</Text>
      </TouchableOpacity>
    </View>
  );
}

const stepBtn = {
  width: 32,
  height: 32,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.surface,
  alignItems: "center" as const,
  justifyContent: "center" as const,
};
const stepTxt = { fontSize: 18, fontWeight: "700" as const, color: colors.ink };
