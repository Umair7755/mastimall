import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Check, Heart, Percent, ShoppingCart, Sparkles, Zap } from "lucide-react-native";
import { useState } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { productImage } from "../lib/api";
import { discountPercent, formatPkr } from "../lib/format";
import { useCart } from "../store/cart";
import { useWishlist } from "../store/wishlist";
import { Tap, tapFeedback } from "./ui";

/** Height of a card for a given width, so loading placeholders match. */
export const cardHeight = (width) => width + 122;

/** Product card in the website's style: photo, sale pill, price, a green "save" pill, and Buy / Cart buttons. */
export function ProductCard({ product, width }) {
  const { c, fonts, isDark, shadow } = useTheme();
  const add = useCart((state) => state.add);
  const toggle = useWishlist((state) => state.toggle);
  const saved = useWishlist((state) => state.items.some((item) => item.id === product.id));
  const [added, setAdded] = useState(false);
  const off = discountPercent(product);
  const image = productImage(product);
  const current = Number(product.currentPrice ?? product.price) || 0;
  const original = Number(product.price) || 0;
  const saving = Math.max(0, original - current);

  function addToCart(goToCart) {
    if (!product.inStock) return;
    add(product, 1);
    tapFeedback("success");
    if (goToCart) {
      router.push("/(tabs)/cart");
      return;
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 1300);
  }

  return (
    <Tap
      onPress={() => router.push(`/product/${product.slug}`)}
      scaleTo={0.975}
      haptic={false}
      style={[styles.card, { width, backgroundColor: c.surface, borderColor: c.line }, isDark ? null : shadow(1)]}
    >
      <View style={[styles.media, { backgroundColor: c.sunken }]}>
        {image ? (
          <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} recyclingKey={product.id} />
        ) : (
          <Text style={{ fontSize: 42 }}>🧸</Text>
        )}

        {off > 0 ? (
          <LinearGradient colors={["#f43f5e", "#e11d48"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.sale}>
            <View style={styles.saleIcon}>
              <Percent size={9} color="#e11d48" strokeWidth={3.2} />
            </View>
            <Text style={[styles.saleText, { fontFamily: fonts.bodyHeavy }]}>{off}% OFF</Text>
          </LinearGradient>
        ) : product.isNew ? (
          <View style={[styles.sale, { backgroundColor: c.brand }]}>
            <Sparkles size={11} color="#fff" strokeWidth={2.4} />
            <Text style={[styles.saleText, { fontFamily: fonts.bodyHeavy }]}>NEW</Text>
          </View>
        ) : null}

        <Tap onPress={() => toggle(product)} style={styles.heart} accessibilityLabel={saved ? "Remove from wishlist" : "Save to wishlist"}>
          <Heart size={15} color={saved ? "#e11d48" : "#0f172a"} fill={saved ? "#e11d48" : "transparent"} strokeWidth={2.2} />
        </Tap>

        {!product.inStock ? (
          <View style={[styles.soldOut, { backgroundColor: c.overlay }]}>
            <Text style={{ fontFamily: fonts.bodyHeavy, color: "#fff", fontSize: 12, letterSpacing: 0.6 }}>SOLD OUT</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text numberOfLines={2} style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, lineHeight: 18, minHeight: 36, color: c.ink }}>
          {product.title}
        </Text>

        <View style={styles.priceRow}>
          <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: c.ink }}>{formatPkr(current)}</Text>
          {saving > 0 ? (
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 11.5, color: c.muted, textDecorationLine: "line-through" }}>{formatPkr(original)}</Text>
          ) : null}
        </View>

        {product.inStock ? (
          <View style={styles.actions}>
            <Tap
              onPress={() => addToCart(true)}
              haptic={false}
              accessibilityLabel={`Buy ${product.title}`}
              style={[styles.action, isDark ? styles.solid : { backgroundColor: c.brandSoft, borderColor: "#c7c2ff" }]}
            >
              {isDark ? <LinearGradient colors={["#8b7bff", "#5b4cf0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
              <View style={{ zIndex: 1 }}>
                <Zap size={14} color={isDark ? "#fff" : c.brand} fill={isDark ? "#fff" : "transparent"} strokeWidth={2.4} />
              </View>
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 13, color: isDark ? "#fff" : c.brand }}>Buy</Text>
            </Tap>
            <Tap
              onPress={() => addToCart(false)}
              haptic={false}
              accessibilityLabel={`Add ${product.title} to cart`}
              style={[
                styles.action,
                added
                  ? { backgroundColor: c.success, borderColor: c.success }
                  : isDark
                  ? [styles.solid, { backgroundColor: "#fbbf24" }]
                  : { backgroundColor: c.accentSoft, borderColor: "#fcd98a" },
              ]}
            >
              {added ? (
                <Check size={14} color="#fff" strokeWidth={3} />
              ) : (
                <ShoppingCart size={14} color={isDark ? "#0f172a" : c.ink} strokeWidth={2.4} />
              )}
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 13, color: added ? "#fff" : isDark ? "#0f172a" : c.ink }}>{added ? "Added" : "Cart"}</Text>
            </Tap>
          </View>
        ) : (
          <View style={[styles.action, { flex: 0, marginTop: 10, backgroundColor: c.sunken, borderColor: c.line }]}>
            <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 13, color: c.muted }}>Sold out</Text>
          </View>
        )}
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  media: { aspectRatio: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  sale: {
    position: "absolute",
    top: 9,
    left: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingLeft: 4,
    paddingRight: 9,
    height: 24,
    borderRadius: 12,
  },
  saleIcon: { width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  saleText: { color: "#fff", fontSize: 11, letterSpacing: 0.3 },
  heart: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },
  soldOut: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  body: { paddingHorizontal: 10, paddingTop: 9, paddingBottom: 10 },
  solid: { borderWidth: 0 },
  priceRow: { flexDirection: "row", alignItems: "baseline", columnGap: 6, flexWrap: "wrap", marginTop: 5 },
  actions: { flexDirection: "row", gap: 7, marginTop: 9 },
  action: {
    flex: 1,
    height: 34,
    borderRadius: 11,
    borderWidth: 1.5,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
});
