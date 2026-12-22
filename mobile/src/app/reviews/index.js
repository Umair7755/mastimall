import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { api } from "../../lib/api";
import { useStoreReviews } from "../../lib/storeQueries";
import { RatingSummary, ReviewCard, breakdownFrom } from "../../components/reviews/ReviewBits";
import { StackHeader } from "../../components/StackHeader";
import { EmptyState, Skeleton, Tap } from "../../components/ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const PenLine = iconFor("pencil", "bold");

/** /reviews — every review in the store (like the website). /reviews?slug=x — one product's reviews. */
export default function ReviewsScreen() {
  const { slug, title } = useLocalSearchParams();
  return slug ? <ProductReviews slug={String(slug)} title={title ? String(title) : ""} /> : <StoreReviews />;
}

function Shell({ title, subtitle, header, items, loading, error, onRetry, onEnd, footer, showProduct, writeSlug }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StackHeader
        title={title}
        subtitle={subtitle}
        right={
          writeSlug ? (
            <Tap onPress={() => router.push(`/reviews/write?slug=${encodeURIComponent(writeSlug)}`)} style={[styles.write, { backgroundColor: c.brand }]}>
              <PenLine size={15} color={c.onBrand} />
              <Text style={[type.buttonSm, { color: c.onBrand }]}>Write</Text>
            </Tap>
          ) : null
        }
      />
      {loading ? (
        <View style={styles.list}>
          <Skeleton style={{ height: 130, borderRadius: 22 }} />
          <Skeleton style={{ height: 150, borderRadius: 20 }} />
          <Skeleton style={{ height: 150, borderRadius: 20 }} />
        </View>
      ) : error ? (
        <EmptyState emoji="📡" title="Couldn't load reviews" text={error.message} action="Try again" onAction={onRetry} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: 40 + insets.bottom }]}
          ListHeaderComponent={header}
          renderItem={({ item }) => <ReviewCard review={item} showProduct={showProduct} />}
          onEndReachedThreshold={0.5}
          onEndReached={onEnd}
          ListFooterComponent={footer}
          ListEmptyComponent={<EmptyState emoji="⭐" title="No reviews yet" text="Be the first to share how your little one liked it." />}
        />
      )}
    </View>
  );
}

function StoreReviews() {
  const { c, shadow } = useTheme();
  const result = useStoreReviews(12);
  const first = result.data?.pages[0];
  const items = result.data?.pages.flatMap((page) => page.items || []) || [];
  const summary = first?.summary || { average: 0, count: 0, breakdown: [] };
  return (
    <Shell
      title="Customer reviews"
      subtitle="Real words from Masti Mall families"
      loading={result.isLoading}
      error={result.error}
      onRetry={() => result.refetch()}
      items={items}
      showProduct
      onEnd={() => {
        if (result.hasNextPage && !result.isFetchingNextPage) result.fetchNextPage();
      }}
      footer={result.isFetchingNextPage ? <ActivityIndicator color={c.ink} style={{ marginVertical: 16 }} /> : null}
      header={
        <View style={[styles.summary, { backgroundColor: c.surface, borderColor: c.line }, shadow(1)]}>
          <RatingSummary average={summary.average} count={summary.count} breakdown={summary.breakdown} />
        </View>
      }
    />
  );
}

function ProductReviews({ slug, title }) {
  const { c, shadow } = useTheme();
  const result = useQuery({ queryKey: ["product-reviews", slug], queryFn: () => api(`/products/${encodeURIComponent(slug)}/reviews`) });
  const items = result.data?.reviews || [];
  const average = items.length ? items.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / items.length : 0;
  return (
    <Shell
      title="Reviews"
      subtitle={title}
      loading={result.isLoading}
      error={result.error}
      onRetry={() => result.refetch()}
      items={items}
      writeSlug={slug}
      header={
        items.length ? (
          <View style={[styles.summary, { backgroundColor: c.surface, borderColor: c.line }, shadow(1)]}>
            <RatingSummary average={average} count={items.length} breakdown={breakdownFrom(items)} />
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingTop: 4, gap: 12, width: "100%", maxWidth: 760, alignSelf: "center" },
  summary: { borderRadius: 22, borderWidth: 1, padding: 18 },
  write: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19 },
});
