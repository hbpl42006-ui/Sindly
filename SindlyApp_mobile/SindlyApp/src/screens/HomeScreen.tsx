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
  useWindowDimensions,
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
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [slideIndex, setSlideIndex] = useState(0);
  const { width } = useWindowDimensions();
  const slideWidth = width;
  const [dismissedIds, setDismissedIds] = useState<number[]>([]);

  useEffect(() => {
    // Banner is best-effort: failures never block the home screen.
    fetchActiveAnnouncements()
      .then((list) => setAnnouncements(list))
      .catch(() => setAnnouncements([]));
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

  type Slide = { key: string; kind: "hero" } | { key: string; kind: "promo"; a: Announcement };
  const slides: Slide[] = [
    { key: "hero", kind: "hero" },
    ...announcements
      .filter((a) => !dismissedIds.includes(a.id))
      .map((a): Slide => ({ key: `a${a.id}`, kind: "promo", a })),
  ];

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
          {/* Compact header: location + bell */}
          <View style={styles.topBar}>
            <View style={styles.locationWrap}>
              <View style={styles.pinCircle}>
                <Ionicons name="location" size={18} color={colors.primary} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.deliverTo}>Delivering to</Text>
                <View style={styles.locationRow}>
                  <Text style={styles.locationText} numberOfLines={1}>
                    {merchants[0]?.zone_name || "Your area"}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={colors.ink} />
                </View>
              </View>
            </View>
            <View style={styles.bell}>
              <Ionicons name="notifications-outline" size={22} color={colors.ink} />
            </View>
          </View>

          {/* Search */}
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.searchBar}
            onPress={() => navigation.navigate("Search")}
          >
            <Ionicons name="search" size={18} color={colors.muted} />
            <Text style={styles.searchPlaceholder}>Search for groceries, snacks...</Text>
          </TouchableOpacity>

          {/* Promo carousel: announcements + brand hero */}
          <FlatList
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            data={slides}
            keyExtractor={(sl) => sl.key}
            style={styles.carousel}
            snapToInterval={slideWidth}
            decelerationRate="fast"
            onMomentumScrollEnd={(e) =>
              setSlideIndex(Math.round(e.nativeEvent.contentOffset.x / slideWidth))
            }
            renderItem={({ item: sl }) => (
              <View style={[styles.slide, { width: slideWidth }]}>
                {sl.kind === "hero" ? (
                  <View style={[styles.slideCard, styles.heroCard]}>
                    <View style={styles.heroBadge}>
                      <Ionicons name="flash" size={12} color={colors.primary} />
                      <Text style={styles.heroBadgeText}>Express · 20–30 min</Text>
                    </View>
                    <Text style={styles.greeting}>
                      {user?.first_name ? `Namaste, ${user.first_name}!` : "Namaste!"}
                    </Text>
                    <Text style={styles.subGreeting}>
                      Fresh groceries, snacks & daily essentials from stores near you.
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.slideCard, styles.promoCard]}>
                    <View style={styles.promoIcon}>
                      <Ionicons name="megaphone-outline" size={20} color={colors.primary} />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.announcementTitle}>{sl.a.title}</Text>
                      <Text style={styles.announcementMsg} numberOfLines={3}>{sl.a.message}</Text>
                    </View>
                    <TouchableOpacity
                      hitSlop={12}
                      style={styles.dismiss}
                      onPress={() => setDismissedIds((ids) => [...ids, sl.a.id])}
                    >
                      <Ionicons name="close" size={18} color={colors.inkSoft} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          />
          {slides.length > 1 && (
            <View style={styles.dots}>
              {slides.map((sl, i) => (
                <View key={sl.key} style={[styles.dot, i === slideIndex && styles.dotActive]} />
              ))}
            </View>
          )}

          {/* Categories */}
          <Text style={styles.sectionTitle}>Shop by category</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipRow}
            contentContainerStyle={{ paddingRight: spacing.lg }}
          >
            <CategoryChip
              variant="circle"
              label="All"
              active={activeCategory === null}
              onPress={() => setActiveCategory(null)}
            />
            {categories.map((cat, i) => (
              <CategoryChip
                variant="circle"
                index={i + 1}
                key={cat.id}
                label={cat.name}
                active={activeCategory === cat.id}
                onPress={() => setActiveCategory(cat.id)}
              />
            ))}
          </ScrollView>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitleInline}>Nearby stores</Text>
            <Text style={styles.countText}>{merchants.length} open</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.storeRow}
            contentContainerStyle={{ paddingRight: spacing.lg, paddingBottom: spacing.sm }}
          >
            {merchants.map((m) => (
              <MerchantCard
                variant="carousel"
                key={m.id}
                merchant={m}
                onPress={() => setActiveCategory(null)}
              />
            ))}
          </ScrollView>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitleInline}>Popular products</Text>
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
  flex: { flex: 1 },
  listContent: {
    padding: spacing.lg,
    backgroundColor: colors.background,
    paddingBottom: spacing.xxl,
  },
  column: { justifyContent: "space-between" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  locationWrap: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 },
  pinCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  deliverTo: { ...typography.caption, color: colors.inkSoft },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  locationText: { ...typography.h3, color: colors.ink, flexShrink: 1 },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F4F1EE",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    height: 48,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  searchPlaceholder: { ...typography.body, color: colors.muted },
  carousel: { marginHorizontal: -spacing.lg },
  slide: { paddingHorizontal: spacing.lg },
  slideCard: { borderRadius: radius.xl, padding: spacing.xl, minHeight: 132, justifyContent: "center" },
  heroCard: { backgroundColor: colors.primary, ...shadow.raised },
  heroBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    marginBottom: spacing.md,
  },
  heroBadgeText: { ...typography.captionBold, color: colors.primaryDark },
  greeting: { ...typography.display, color: colors.white },
  subGreeting: { ...typography.body, color: "rgba(255,255,255,0.92)", marginTop: spacing.xs },
  promoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryRing,
  },
  promoIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  announcementTitle: { ...typography.h3, color: colors.ink },
  announcementMsg: { ...typography.body, color: colors.inkSoft, marginTop: 2 },
  dismiss: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: spacing.md },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { width: 18, backgroundColor: colors.primary },
  chipRow: { marginBottom: spacing.lg },
  storeRow: { marginHorizontal: -spacing.lg, paddingLeft: spacing.lg, marginBottom: spacing.lg },
  sectionTitle: { ...typography.h2, color: colors.ink, marginTop: spacing.xl, marginBottom: spacing.md },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: spacing.md,
  },
  sectionTitleInline: { ...typography.h2, color: colors.ink },
  countText: { ...typography.captionBold, color: colors.muted },
});
