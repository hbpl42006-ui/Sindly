import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Announcement, fetchActiveAnnouncements } from "../api/growth";
import { fetchCategories, fetchMerchants, fetchProducts } from "../api/catalog";
import { CategoryChip } from "../components/CategoryChip";
import { MerchantCard } from "../components/MerchantCard";
import { ProductCard } from "../components/ProductCard";
import { EmptyView, ErrorView, LoadingView } from "../components/StateView";
import { useAuth } from "../context/AuthContext";
import { HomeStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { Category, Merchant, ProductListItem } from "../types";

type Props = NativeStackScreenProps<HomeStackParamList, "Home">;

type LoadState = "loading" | "success" | "error";

export function HomeScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [state, setState] = useState<LoadState>("loading");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [dismissedIds, setDismissedIds] = useState<number[]>([]);

  useEffect(() => {
    // Banner is best-effort: failures never block the home screen.
    fetchActiveAnnouncements()
      .then((list) => setAnnouncement(list[0] ?? null))
      .catch(() => setAnnouncement(null));
  }, []);

  const load = useCallback(async (categoryId: number | null) => {
    try {
      const [cats, mers, prods] = await Promise.all([
        fetchCategories(),
        fetchMerchants(),
        fetchProducts(categoryId ? { category: categoryId } : undefined),
      ]);
      setCategories(cats);
      setMerchants(mers);
      setProducts(prods);
      setErrorMsg("");
      setState("success");
    } catch (e) {
      console.log("HomeScreen load error:", e);
      const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      setErrorMsg(msg);
      setState("error");
    }
  }, []);

  useEffect(() => {
    load(activeCategory);
  }, [load, activeCategory]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(activeCategory);
    setRefreshing(false);
  }, [load, activeCategory]);

  if (state === "loading") {
    return <LoadingView label="Loading Sindly..." />;
  }
  if (state === "error") {
    return (
      <ErrorView
        message={`Couldn't load the home screen.\n\n${errorMsg}`}
        onRetry={() => load(activeCategory)}
      />
    );
  }

  return (
    <FlatList
      data={products}
      key="2-col"
      numColumns={2}
      keyExtractor={(item) => String(item.id)}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
        />
      }
      columnWrapperStyle={styles.column}
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={
        <View>
          {announcement && !dismissedIds.includes(announcement.id) && (
            <View style={styles.announcement}>
              <View style={styles.announcementText}>
                <Text style={styles.announcementTitle}>{announcement.title}</Text>
                <Text style={styles.announcementMsg}>{announcement.message}</Text>
              </View>
              <TouchableOpacity
                hitSlop={10}
                onPress={() => setDismissedIds((ids) => [...ids, announcement.id])}
              >
                <Ionicons name="close" size={20} color={colors.ink} />
              </TouchableOpacity>
            </View>
          )}
          {/* YumQuick-inspired warm dark hero banner */}
          <View style={styles.heroBanner}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>⚡ Express Delivery · 20–30 min</Text>
            </View>
            <Text style={styles.greeting}>
              {user?.first_name ? `Namaste, ${user.first_name}!` : "Namaste!"}
            </Text>
            <Text style={styles.subGreeting}>
              Fresh groceries, snacks & daily essentials from stores near you.
            </Text>
          </View>

          {/* Search bar navigating to SearchScreen */}
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.searchBar}
            onPress={() => navigation.navigate("Search")}
          >
            <Ionicons name="search" size={18} color={colors.muted} />
            <Text style={styles.searchPlaceholder}>
              Search products, groceries, stores...
            </Text>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Categories</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipRow}
            contentContainerStyle={{ paddingRight: spacing.lg, paddingVertical: 2 }}
          >
            <CategoryChip
              label="All"
              active={activeCategory === null}
              onPress={() => setActiveCategory(null)}
            />
            {categories.map((cat) => (
              <CategoryChip
                key={cat.id}
                label={cat.name}
                active={activeCategory === cat.id}
                onPress={() => setActiveCategory(cat.id)}
              />
            ))}
          </ScrollView>

          <Text style={styles.sectionTitle}>Nearby Stores</Text>
          {merchants.map((m) => (
            <MerchantCard
              key={m.id}
              merchant={m}
              onPress={() => setActiveCategory(null)}
            />
          ))}

          <View style={styles.productsHeader}>
            <Text style={styles.sectionTitle}>Popular Products</Text>
            <Text style={styles.countText}>{products.length} items</Text>
          </View>
        </View>
      }
      renderItem={({ item }) => (
        <ProductCard
          product={item}
          onPress={() =>
            navigation.navigate("ProductDetails", { productId: item.id })
          }
        />
      )}
      ListEmptyComponent={
        <EmptyView message="No products found in this category." />
      }
    />
  );
}

const styles = StyleSheet.create({
  announcement: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  announcementText: { flex: 1 },
  announcementTitle: { ...typography.h3, color: colors.ink },
  announcementMsg: { ...typography.body, color: colors.inkSoft },
  listContent: {
    padding: spacing.lg,
    backgroundColor: colors.background,
    paddingBottom: spacing.xxl,
  },
  column: {
    justifyContent: "space-between",
  },
  heroBanner: {
    backgroundColor: colors.headerDark,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  heroBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.headerMid,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    marginBottom: spacing.md,
  },
  heroBadgeText: {
    color: colors.primaryLight,
    fontSize: 11,
    fontWeight: "700",
  },
  greeting: {
    fontSize: 28,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  subGreeting: {
    ...typography.body,
    color: "#E8D7CE",
    marginTop: spacing.xs,
    lineHeight: 20,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    height: 46,
    gap: spacing.sm,
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  searchPlaceholder: {
    ...typography.body,
    color: colors.muted,
  },
  chipRow: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.ink,
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  productsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.sm,
  },
  countText: {
    ...typography.caption,
    color: colors.muted,
    fontWeight: "600",
  },
});
