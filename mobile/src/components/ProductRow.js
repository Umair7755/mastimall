import { FlatList, View } from "react-native";
import { ProductCard, cardHeight } from "./ProductCard";
import { Skeleton } from "./ui";

/** Horizontal rail of product cards. */
export function ProductRow({ items, loading, cardWidth = 168 }) {
  if (loading) {
    return (
      <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 16 }}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} style={{ width: cardWidth, height: cardHeight(cardWidth), borderRadius: 20 }} />
        ))}
      </View>
    );
  }
  if (!items?.length) return null;
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 6, paddingTop: 2 }}
      renderItem={({ item }) => <ProductCard product={item} width={cardWidth} />}
    />
  );
}
