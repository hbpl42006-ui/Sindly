import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { fetchCategories } from "../api/catalog";
import {
  clearAllRecentSearches,
  fetchRecentSearches,
  fetchSuggestions,
  fetchTrendingSearches,
  RecentSearchItem,
  searchMerchants,
  searchProducts,
  SortOption,
  TrendingSearchItem,
} from "../api/search";
import { CategoryChip } from "../components/CategoryChip";
import { MerchantCard } from "../components/MerchantCard";
import { ProductCard } from "../components/ProductCard";
import { HomeStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { Category, Merchant, ProductListItem } from "../types";

type Props = NativeStackScreenProps<HomeStackParamList, "Search">;

const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: "relevance", label: "Relevance" },
  { key: "price_asc", label: "Price: Low → High" },
  { key: "price_desc", label: "Price: High → Low" },
];

export function SearchScreen({ navigation }: Props) {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recent, setRecent] = useState<RecentSearchItem[]>([]);
  const [trending, setTrending] = useState<TrendingSearchItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [activeCategory, setActiveCategory] = useState<number | null>(null);
  const [sort, setSort] = useState<SortOption>("relevance");
  const [maxPrice, setMaxPrice] = useState("");

  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(false);

  const loadDiscovery = useCallback(async () => {
    try {
      const [rec, trd, cats] = await Promise.all([
        fetchRecentSearches(),
        fetchTrendingSearches(),
        fetchCategories(),
      ]);
      setRecent(rec);
      setTrending(trd);
      setCategories(cats);
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    loadDiscovery();
  }, [loadDiscovery]);

  // Debounced autocomplete (300ms)
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || trimmed === submittedQuery) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const list = await fetchSuggestions(trimmed);
        setSuggestions(list);
      } catch {
        setSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, submittedQuery]);

  const runSearch = useCallback(
    async (
      qText: string,
      opts?: { category?: number | null; sort?: SortOption; maxPrice?: string }
    ) => {
      const clean = qText.trim();
      setQuery(clean);
      setSubmittedQuery(clean);
      setSuggestions([]);
      setLoading(true);
      try {
        const [pRes, mRes] = await Promise.all([
          searchProducts({
            q: clean,
            category: opts?.category !== undefined ? opts.category : activeCategory,
            sort: opts?.sort ?? sort,
            max_price: (opts?.maxPrice ?? maxPrice).trim() || undefined,
          }),
          clean ? searchMerchants(clean) : Promise.resolve({ results: [] as Merchant[] }),
        ]);
        setProducts(pRes.results);
        setMerchants(mRes.results);
        if (clean) {
          fetchRecentSearches().then(setRecent).catch(() => {});
        }
      } finally {
        setLoading(false);
      }
    },
    [activeCategory, sort, maxPrice]
  );

  const handleClearRecent = async () => {
    await clearAllRecentSearches();
    setRecent([]);
  };

  const showDiscovery = !submittedQuery && !query.trim();

  return (
    <View style={styles.container}>
      {/* Search Input Bar */}
      <View style={styles.searchBarWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            style={styles.input}
            placeholder="Search products, groceries, stores..."
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={(val) => {
              setQuery(val);
              if (!val.trim()) setSubmittedQuery("");
            }}
            onSubmitEditing={() => runSearch(query)}
            returnKeyType="search"
            autoFocus
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setQuery("");
                setSubmittedQuery("");
                setSuggestions([]);
              }}
            >
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Autocomplete Suggestions */}
      {suggestions.length > 0 && (
        <View style={styles.suggestionsCard}>
          {suggestions.map((item) => (
            <TouchableOpacity
              key={item}
              style={styles.suggestionRow}
              onPress={() => runSearch(item)}
            >
              <Ionicons name="search-outline" size={15} color={colors.inkSoft} />
              <Text style={styles.suggestionText}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {showDiscovery ? (
          <>
            {recent.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Recent Searches</Text>
                  <TouchableOpacity onPress={handleClearRecent}>
                    <Text style={styles.clearText}>Clear all</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.chipsWrap}>
                  {recent.map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      style={styles.queryChip}
                      onPress={() => runSearch(r.query)}
                    >
                      <Ionicons name="time-outline" size={13} color={colors.inkSoft} />
                      <Text style={styles.queryChipText}>{r.query}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {trending.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Trending 🔥</Text>
                <View style={styles.chipsWrap}>
                  {trending.map((t) => (
                    <TouchableOpacity
                      key={t.query}
                      style={[styles.queryChip, styles.trendingChip]}
                      onPress={() => runSearch(t.query)}
                    >
                      <Text style={styles.trendingChipText}>{t.query}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
          </>
        ) : (
          <>
            {/* Filter & Sort Bar */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterRow}
            >
              <CategoryChip
                label="All"
                active={activeCategory === null}
                onPress={() => {
                  setActiveCategory(null);
                  runSearch(submittedQuery || query, { category: null });
                }}
              />
              {categories.map((c) => (
                <CategoryChip
                  key={c.id}
                  label={c.name}
                  active={activeCategory === c.id}
                  onPress={() => {
                    setActiveCategory(c.id);
                    runSearch(submittedQuery || query, { category: c.id });
                  }}
                />
              ))}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.sortRow}
            >
              {SORT_OPTIONS.map((opt) => {
                const active = sort === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.sortPill, active && styles.sortPillActive]}
                    onPress={() => {
                      setSort(opt.key);
                      runSearch(submittedQuery || query, { sort: opt.key });
                    }}
                  >
                    <Text style={[styles.sortText, active && styles.sortTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TextInput
                style={styles.maxPriceInput}
                placeholder="Max ₹"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                value={maxPrice}
                onChangeText={setMaxPrice}
                onSubmitEditing={() =>
                  runSearch(submittedQuery || query, { maxPrice })
                }
              />
            </ScrollView>

            {loading ? (
              <ActivityIndicator
                color={colors.primary}
                size="large"
                style={{ marginTop: 40 }}
              />
            ) : products.length === 0 && merchants.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="search-outline" size={44} color={colors.muted} />
                <Text style={styles.emptyTitle}>No results found</Text>
                <Text style={styles.emptySub}>
                  Try another keyword or clear filters.
                </Text>
              </View>
            ) : (
              <>
                {merchants.length > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Stores</Text>
                    {merchants.map((m) => (
                      <MerchantCard
                        key={m.id}
                        merchant={m}
                        onPress={() => {}}
                      />
                    ))}
                  </View>
                )}

                {products.length > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                      Products ({products.length})
                    </Text>
                    <View style={styles.grid}>
                      {products.map((p) => (
                        <View key={p.id} style={styles.gridItem}>
                          <ProductCard
                            product={p}
                            onPress={() =>
                              navigation.navigate("ProductDetails", {
                                productId: p.id,
                              })
                            }
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  searchBarWrap: {
    backgroundColor: colors.headerDark,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    paddingTop: spacing.xs,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: spacing.sm,
  },
  input: { flex: 1, fontSize: 15, color: colors.ink },
  suggestionsCard: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.lg,
    marginTop: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  suggestionText: { ...typography.body, color: colors.ink },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxl },
  section: { marginBottom: spacing.lg },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  sectionTitle: { ...typography.h3, color: colors.ink, marginBottom: spacing.sm },
  clearText: { ...typography.caption, color: colors.danger, fontWeight: "700" },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  queryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  queryChipText: { ...typography.body, color: colors.ink },
  trendingChip: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryLight,
  },
  trendingChipText: {
    ...typography.bodyBold,
    color: colors.primaryDark,
  },
  filterRow: { marginBottom: spacing.sm },
  sortRow: { marginBottom: spacing.md },
  sortPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.sm,
    justifyContent: "center",
  },
  sortPillActive: {
    backgroundColor: colors.headerDark,
    borderColor: colors.headerDark,
  },
  sortText: { ...typography.caption, color: colors.ink, fontWeight: "600" },
  sortTextActive: { color: "#FFFFFF" },
  maxPriceInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minWidth: 74,
    height: 30,
    fontSize: 12,
    color: colors.ink,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -spacing.xs },
  gridItem: { width: "50%" },
  emptyBox: { alignItems: "center", marginTop: 60 },
  emptyTitle: { ...typography.h3, color: colors.ink, marginTop: spacing.sm },
  emptySub: { ...typography.body, color: colors.muted, marginTop: 4 },
});
