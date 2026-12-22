import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { iconFor } from "../components/icons";
import { useTheme } from "../theme/ThemeProvider";
import { type } from "../theme/tokens";
import { useDepartments, useProductList } from "../lib/queries";
import { AGE_BANDS, formatPkr } from "../lib/format";
import { AUDIENCE_LABELS, SORTS, budgetBySlug, gridLayout } from "../lib/catalog";
import { ProductCard, cardHeight } from "../components/ProductCard";
import { EMPTY_FILTERS, FilterSheet, activeFilterCount } from "../components/catalog/FilterSheet";
import { Chip, EmptyState, IconButton, Skeleton, Tap } from "../components/ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const ArrowLeft = iconFor("arrowLeft", "bold");
const Search = iconFor("search", "bold");
const SlidersHorizontal = iconFor("sliders", "bold");
const X = iconFor("close", "bold");

const one = (value) => (Array.isArray(value) ? value[0] : value) || "";
const list = (value) =>
  one(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

function initialFilters(params) {
  return {
    ...EMPTY_FILTERS,
    sort: one(params.sort) || "popular",
    category: one(params.category),
    age: list(params.age),
    audience: list(params.audience),
    budget: one(params.budget),
    minPrice: one(params.minPrice),
    maxPrice: one(params.maxPrice),
    brand: one(params.brand),
    inStock: one(params.inStock) === "1",
    onSale: one(params.onSale) === "1",
  };
}

function titleFor(params, filters, departments) {
  if (params.title) return one(params.title);
  if (params.q) return `“${one(params.q)}”`;
  const department = departments?.find((d) => d.slug === params.department);
  if (filters.category && department) {
    const all = (department.categories || []).flatMap((cat) => [cat, ...(cat.children || [])]);
    const found = all.find((cat) => cat.slug === filters.category);
    if (found) return found.name;
  }
  if (params.audience && !params.department) return AUDIENCE_LABELS[one(params.audience)] || "Shop";
  if (params.age && !params.department) {
    const band = AGE_BANDS.find((item) => item.id === one(params.age));
    if (band) return `Ages ${band.label}`;
  }
  if (params.budget) {
    const band = budgetBySlug(one(params.budget));
    if (band) return band.max ? `Under ${formatPkr(band.max)}` : `${formatPkr(band.min)} and up`;
  }
  if (params.onSale) return "Sales";
  if (params.isNew || params.sort === "new") return "Just landed";
  if (department) return department.name;
  return "All products";
}

export default function ProductsScreen() {
  const params = useLocalSearchParams();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const departments = useDepartments();
  const [filters, setFilters] = useState(() => initialFilters(params));
  const [sheet, setSheet] = useState(false);

  const department = (departments.data || []).find((d) => d.slug === params.department);
  const categories = department?.categories || [];

  const apiParams = useMemo(
    () => ({
      department: one(params.department) || undefined,
      q: one(params.q) || undefined,
      tag: one(params.tag) || undefined,
      isNew: one(params.isNew) || undefined,
      featured: one(params.featured) || undefined,
      excludeAdult: one(params.excludeAdult) || undefined,
      category: filters.category || undefined,
      sort: filters.sort,
      age: filters.age.join(",") || undefined,
      audience: filters.audience.join(",") || undefined,
      budget: filters.budget || undefined,
      minPrice: filters.minPrice || undefined,
      maxPrice: filters.maxPrice || undefined,
      brand: filters.brand || undefined,
      inStock: filters.inStock ? 1 : undefined,
      onSale: filters.onSale ? 1 : undefined,
    }),
    [params.department, params.q, params.tag, params.isNew, params.featured, params.excludeAdult, filters]
  );
  const result = useProductList(apiParams);
  const items = result.data?.pages.flatMap((page) => page.items) || [];
  const total = result.data?.pages[0]?.total ?? 0;
  const facets = result.data?.pages[0]?.facets;
  const grid = gridLayout(width);
  const count = activeFilterCount(filters);
  const title = titleFor(params, filters, departments.data);

  // Subcategories of the open category, like the chip row on the website's category page.
  const parentCat = filters.category
    ? categories.find((cat) => cat.slug === filters.category || (cat.children || []).some((child) => child.slug === filters.category))
    : null;
  const subcats = (parentCat?.children || []).filter((child) => child.active !== false);

  // Removable chips for what is switched on, so a filter is one tap away from gone.
  const pills = [];
  if (filters.category) {
    const found = categories.flatMap((cat) => [cat, ...(cat.children || [])]).find((cat) => cat.slug === filters.category);
    pills.push({ key: "category", label: found?.name || filters.category, clear: { category: "" } });
  }
  filters.age.forEach((band) => pills.push({ key: `age-${band}`, label: `${AGE_BANDS.find((b) => b.id === band)?.label || band} yrs`, clear: { age: filters.age.filter((b) => b !== band) } }));
  filters.audience.forEach((who) => pills.push({ key: `who-${who}`, label: AUDIENCE_LABELS[who] || who, clear: { audience: filters.audience.filter((w) => w !== who) } }));
  if (filters.budget) pills.push({ key: "budget", label: budgetBySlug(filters.budget)?.label || filters.budget, clear: { budget: "" } });
  if (filters.minPrice || filters.maxPrice)
    pills.push({ key: "price", label: `Rs ${filters.minPrice || 0} – ${filters.maxPrice || "any"}`, clear: { minPrice: "", maxPrice: "" } });
  if (filters.brand) pills.push({ key: "brand", label: filters.brand, clear: { brand: "" } });
  if (filters.inStock) pills.push({ key: "stock", label: "In stock", clear: { inStock: false } });
  if (filters.onSale) pills.push({ key: "sale", label: "On sale", clear: { onSale: false } });

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <IconButton icon={ArrowLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.sectionTitle, { color: c.ink }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[type.caption, { color: c.muted }]}>{result.isLoading ? "Loading…" : `${total} item${total === 1 ? "" : "s"}`}</Text>
        </View>
        <IconButton icon={Search} label="Search" onPress={() => router.push("/search")} />
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Tap onPress={() => setSheet(true)} style={[styles.filterBtn, { backgroundColor: count ? c.brand : c.surface, borderColor: count ? c.brand : c.line }]}>
            <SlidersHorizontal size={15} color={count ? c.onBrand : c.ink} strokeWidth={2.2} />
            <Text style={[type.label, { color: count ? c.onBrand : c.ink }]}>Filters{count ? ` · ${count}` : ""}</Text>
          </Tap>
          {pills.length
            ? pills.map((pill) => (
                <Tap key={pill.key} onPress={() => setFilters((f) => ({ ...f, ...pill.clear }))} style={[styles.pill, { backgroundColor: c.brandSoft }]}>
                  <Text style={[type.label, { color: c.brand }]}>{pill.label}</Text>
                  <X size={13} color={c.brand} strokeWidth={2.6} />
                </Tap>
              ))
            : null}
          <View style={[styles.divider, { backgroundColor: c.line }]} />
          {SORTS.map((option) => (
            <Chip key={option.id} label={option.id === "price-asc" ? "Price ↑" : option.id === "price-desc" ? "Price ↓" : option.label} active={filters.sort === option.id} onPress={() => setFilters((f) => ({ ...f, sort: option.id }))} />
          ))}
        </ScrollView>
      </View>

      {subcats.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={styles.subcats}>
          {[{ slug: parentCat.slug, name: "All", emoji: "✨" }, ...subcats].map((sub) => {
            const on = filters.category === sub.slug;
            return (
              <Tap
                key={sub.slug}
                haptic={false}
                onPress={() => setFilters((f) => ({ ...f, category: sub.slug }))}
                style={[styles.subcat, { backgroundColor: on ? c.ink : c.surface, borderColor: on ? c.ink : c.line }]}
              >
                {sub.emoji ? <Text style={{ fontSize: 14 }}>{sub.emoji}</Text> : null}
                <Text style={[type.label, { color: on ? c.canvas : c.inkSoft }]} numberOfLines={1}>{sub.name}</Text>
              </Tap>
            );
          })}
        </ScrollView>
      ) : null}

      {result.isLoading ? (
        <View style={[styles.grid, { paddingHorizontal: grid.padding, gap: grid.gap, width: grid.contentWidth, alignSelf: "center" }]}>
          {Array.from({ length: grid.columns * 2 }, (_, i) => (
            <Skeleton key={i} style={{ width: grid.cardWidth, height: cardHeight(grid.cardWidth), borderRadius: 20 }} />
          ))}
        </View>
      ) : result.error ? (
        <EmptyState emoji="📡" title="Couldn't load toys" text={result.error.message} action="Try again" onAction={() => result.refetch()} />
      ) : (
        <FlatList
          key={`cols-${grid.columns}`}
          data={items}
          keyExtractor={(item) => item.id}
          numColumns={grid.columns}
          columnWrapperStyle={{ gap: grid.gap }}
          style={{ width: grid.contentWidth, alignSelf: "center" }}
          contentContainerStyle={{ paddingHorizontal: grid.padding, paddingTop: 4, paddingBottom: 40 + insets.bottom, gap: grid.gap }}
          renderItem={({ item }) => <ProductCard product={item} width={grid.cardWidth} />}
          onEndReachedThreshold={0.6}
          onEndReached={() => {
            if (result.hasNextPage && !result.isFetchingNextPage) result.fetchNextPage();
          }}
          ListFooterComponent={result.isFetchingNextPage ? <ActivityIndicator color={c.ink} style={{ marginVertical: 20 }} /> : null}
          ListEmptyComponent={
            <EmptyState
              emoji="🔍"
              title="Nothing here yet"
              text={count ? "Try fewer filters." : "Try another search, or browse all toys."}
              action={count ? "Clear filters" : "Browse all"}
              onAction={() => (count ? setFilters({ ...EMPTY_FILTERS, sort: filters.sort }) : router.replace("/products"))}
            />
          }
        />
      )}

      <FilterSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        value={filters}
        onApply={setFilters}
        facets={facets}
        categories={categories}
        hide={params.department ? [] : ["category"]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  subcats: { paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  subcat: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1 },
  top: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 10 },
  chips: { paddingHorizontal: 16, gap: 8, paddingVertical: 8, alignItems: "center" },
  filterBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1 },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17 },
  divider: { width: 1, height: 22, marginHorizontal: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingTop: 8 },
});
