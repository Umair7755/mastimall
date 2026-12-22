import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { useDepartments, useProductRow } from "../../lib/queries";
import { DEPARTMENT_FINDER, gridLayout } from "../../lib/catalog";
import { ProductCard, cardHeight } from "../../components/ProductCard";
import { ProductRow } from "../../components/ProductRow";
import { FindTiles } from "../../components/home/FindTiles";
import { TrustStrip } from "../../components/home/StoreSections";
import { StackHeader } from "../../components/StackHeader";
import { EmptyState, IconButton, SectionHeader, Skeleton, Tap } from "../../components/ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const ArrowRight = iconFor("arrowRight", "bold");
const Search = iconFor("search", "bold");

/** Department landing (website DepartmentHome): find chips, new arrivals, the full shelf. */
export default function DepartmentScreen() {
  const { slug } = useLocalSearchParams();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const departments = useDepartments();
  const department = (departments.data || []).find((d) => d.slug === slug);
  const fresh = useProductRow({ department: slug, isNew: 1, sort: "new" }, 10);
  const all = useProductRow({ department: slug, sort: "popular" }, 12);
  const grid = gridLayout(width);
  const name = department?.name || String(slug || "");
  const isDecor = slug === "decor" || department?.themeKey === "decor";
  const groups = DEPARTMENT_FINDER[slug] || (isDecor ? DEPARTMENT_FINDER.decor : ["budget"]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  if (departments.isSuccess && !department) {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas }}>
        <StackHeader title="Shop" />
        <EmptyState emoji="🧭" title="This shelf moved" text="Browse everything in the store instead." action="Browse all" onAction={() => router.replace("/products")} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StackHeader title={name} subtitle={isDecor ? "Style the home" : "Find faster"} right={<IconButton icon={Search} label="Search" onPress={() => router.push("/search")} />} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 + insets.bottom }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.muted} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingTop: 6 }}>
          <FindTiles groups={groups} department={slug} categories={department?.categories || []} />
        </View>

        {!isDecor && department?.categories?.length ? (
          <View style={{ marginTop: 26 }}>
            <SectionHeader title="Categories" />
            <View style={styles.cats}>
              {department.categories.map((cat) => (
                <Tap
                  key={cat.slug}
                  onPress={() => router.push(`/products?department=${slug}&category=${cat.slug}`)}
                  style={[styles.cat, { backgroundColor: c.surface, borderColor: c.line }]}
                >
                  {cat.emoji ? <Text style={{ fontSize: 15 }}>{cat.emoji}</Text> : null}
                  <Text style={[type.label, { color: c.ink }]} numberOfLines={1}>
                    {cat.name}
                  </Text>
                </Tap>
              ))}
            </View>
          </View>
        ) : null}

        {fresh.isLoading || fresh.data?.length ? (
          <View style={{ marginTop: 28 }}>
            <SectionHeader title={`New ${name.toLowerCase()}`} subtitle="Just arrived on the shelf." action="See all" onAction={() => router.push(`/products?department=${slug}&isNew=1&sort=new&title=${encodeURIComponent(`New ${name.toLowerCase()}`)}`)} />
            <ProductRow items={fresh.data} loading={fresh.isLoading} />
          </View>
        ) : null}

        <View style={{ marginTop: 28 }}>
          <SectionHeader title={`All ${name.toLowerCase()}`} subtitle={`Every ${name.toLowerCase()} piece on the shelf.`} action="See all" onAction={() => router.push(`/products?department=${slug}`)} />
          <View style={[styles.grid, { gap: grid.gap, paddingHorizontal: grid.padding, width: grid.contentWidth }]}>
            {all.isLoading
              ? Array.from({ length: grid.columns * 2 }, (_, i) => <Skeleton key={i} style={{ width: grid.cardWidth, height: cardHeight(grid.cardWidth), borderRadius: 20 }} />)
              : (all.data || []).map((product) => <ProductCard key={product.id} product={product} width={grid.cardWidth} />)}
          </View>
          {all.data?.length ? (
            <Tap onPress={() => router.push(`/products?department=${slug}`)} style={[styles.more, { borderColor: c.line, backgroundColor: c.surface }]}>
              <Text style={[type.button, { color: c.ink }]}>Browse all {name.toLowerCase()}</Text>
              <ArrowRight size={17} color={c.ink} />
            </Tap>
          ) : null}
        </View>

        <View style={{ marginTop: 30 }}>
          <TrustStrip withMix={false} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cats: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 20 },
  cat: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, maxWidth: "100%" },
  grid: { flexDirection: "row", flexWrap: "wrap", alignSelf: "center" },
  more: { marginHorizontal: 20, marginTop: 16, height: 50, borderRadius: 16, borderWidth: 1.5, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
