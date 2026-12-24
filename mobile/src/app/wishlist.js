import { FlatList, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ArrowLeft } from "../components/glyphs";
import { useTheme } from "../theme/ThemeProvider";
import { useWishlist } from "../store/wishlist";
import { ProductCard } from "../components/ProductCard";
import { EmptyState, IconButton, T } from "../components/ui";

export default function WishlistScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const items = useWishlist((state) => state.items);
  const cardWidth = (Math.min(width, 560) - 32 - 12) / 2;
  // Saved items keep only the basics; the card needs these fields.
  const products = items.map((item) => ({ ...item, images: item.image ? [{ url: item.image }] : [], stock: 20 }));

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 12 }}>
        <IconButton icon={ArrowLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <T v="title">Wishlist</T>
      </View>
      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 + insets.bottom, gap: 12 }}
        renderItem={({ item }) => <ProductCard product={item} width={cardWidth} />}
        ListEmptyComponent={
          <EmptyState emoji="💛" title="No saved toys yet" text="Tap the heart on any toy to keep it here." action="Find toys" onAction={() => router.push("/(tabs)/shop")} />
        }
      />
    </View>
  );
}
