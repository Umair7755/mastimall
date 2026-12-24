import { useRef, useState } from "react";
import { FlatList, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Check, Heart, Minus, Plus, ShoppingCart, Star, Zap } from "../../components/glyphs";
import { I } from "../../components/icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { useProduct } from "../../lib/queries";
import { assetUrl } from "../../lib/api";
import { ageLabel, discountPercent, formatPkr } from "../../lib/format";
import { useCart, cartCount } from "../../store/cart";
import { useWishlist } from "../../store/wishlist";
import { Button, EmptyState, IconButton, Price, SectionHeader, Skeleton, T, Tap, tapFeedback } from "../../components/ui";
import { ProductRow } from "../../components/ProductRow";
import { Shake } from "../../components/Shake";
import { ProductActions, ProductReviews } from "../../components/product/ProductExtras";
import { useCheckoutSettings } from "../../lib/storeQueries";

export default function ProductScreen() {
  const { slug } = useLocalSearchParams();
  const { c, fonts, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data, isLoading, error, refetch } = useProduct(slug);
  const delivery = useCheckoutSettings();
  const add = useCart((state) => state.add);
  const count = useCart(cartCount);
  const toggle = useWishlist((state) => state.toggle);
  const product = data?.product;
  const saved = useWishlist((state) => state.items.some((item) => item.id === product?.id));
  const [slide, setSlide] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [more, setMore] = useState(false);
  const gallery = useRef(null);
  const buyShake = useRef(null);
  const galleryWidth = Math.min(width, 560);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: c.surface }}>
        <Skeleton style={{ width: galleryWidth, height: galleryWidth, borderRadius: 0 }} />
        <View style={{ padding: 20, gap: 12 }}>
          <Skeleton style={{ height: 24, width: "80%" }} />
          <Skeleton style={{ height: 20, width: "40%" }} />
          <Skeleton style={{ height: 80 }} />
        </View>
      </View>
    );
  }

  if (error || !product) {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 40 }}>
        <EmptyState emoji="🙈" title="Couldn't open this toy" text={error?.message || "It may have been removed."} action="Try again" onAction={refetch} />
        <Button label="Go back" variant="ghost" size="md" onPress={() => router.back()} style={{ marginHorizontal: 40 }} />
      </View>
    );
  }

  const images = (product.images || []).map((img) => assetUrl(img.url)).filter(Boolean);
  const off = discountPercent(product);
  const maxQty = Math.min(20, product.stock > 0 ? product.stock : 20);
  const lowStock = product.inStock && product.stock > 0 && product.stock <= 5;

  function addToCart(goToCart) {
    add(product, qty);
    tapFeedback("success");
    if (goToCart) {
      router.push("/(tabs)/cart");
      return;
    }
    setAdded(true);
    buyShake.current?.shake();
    setTimeout(() => setAdded(false), 1600);
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }} showsVerticalScrollIndicator={false}>
        {/* Gallery */}
        <View style={{ width: galleryWidth, height: galleryWidth, alignSelf: "center", backgroundColor: c.sunken }}>
          {images.length ? (
            <FlatList
              ref={gallery}
              data={images}
              keyExtractor={(uri, i) => `${i}-${uri}`}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setSlide(Math.round(e.nativeEvent.contentOffset.x / galleryWidth))}
              renderItem={({ item }) => (
                <Image source={{ uri: item }} style={{ width: galleryWidth, height: galleryWidth }} contentFit="cover" transition={250} />
              )}
            />
          ) : (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 80 }}>🧸</Text>
            </View>
          )}
          <View style={[styles.galleryTop, { top: insets.top + 8 }]}>
            <IconButton icon={ArrowLeft} tone="glass" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <IconButton
                icon={Heart}
                tone="glass"
                label={saved ? "Remove from wishlist" : "Save to wishlist"}
                iconColor={saved ? "#e5484d" : undefined}
                fill={saved ? "#e5484d" : undefined}
                onPress={() => toggle(product)}
              />
              <IconButton icon={ShoppingCart} tone="glass" label="Cart" badge={count ? String(count > 9 ? "9+" : count) : null} onPress={() => router.push("/(tabs)/cart")} />
            </View>
          </View>
          {images.length > 1 ? (
            <View style={styles.dots}>
              {images.slice(0, 8).map((uri, i) => (
                <View key={`${i}-${uri}`} style={[styles.dot, { width: i === slide ? 16 : 6, backgroundColor: i === slide ? "#fff" : "rgba(255,255,255,0.55)" }]} />
              ))}
            </View>
          ) : null}
        </View>

        {/* Details sheet */}
        <View style={[styles.sheet, { backgroundColor: c.surface }]}>
          {images.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 18 }}>
              {images.map((uri, i) => (
                <Tap
                  key={`${i}-${uri}`}
                  haptic={false}
                  onPress={() => {
                    setSlide(i);
                    gallery.current?.scrollToOffset({ offset: i * galleryWidth, animated: true });
                  }}
                  style={[styles.thumb, { borderColor: i === slide ? c.ink : "transparent", backgroundColor: c.sunken }]}
                >
                  <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                </Tap>
              ))}
            </ScrollView>
          ) : null}

          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
            {off > 0 ? <Tag bg={c.saleSoft} fg={c.sale} label={`${off}% OFF`} /> : null}
            {product.isNew ? <Tag bg={c.brandSoft} fg={c.brand} label="NEW" /> : null}
            <Tag
              bg={product.inStock ? c.successSoft : c.sunken}
              fg={product.inStock ? c.success : c.muted}
              label={product.inStock ? (lowStock ? `ONLY ${product.stock} LEFT` : "IN STOCK") : "SOLD OUT"}
            />
          </View>

          <Text style={{ fontFamily: fonts.displayMedium, fontSize: 21, lineHeight: 27, color: c.ink, marginTop: 10 }}>{product.title}</Text>

          {product.ratingCount > 0 ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 3, marginTop: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} size={13} color={c.sunDeep} fill={n <= Math.round(product.ratingAvg) ? c.sun : "transparent"} />
              ))}
              <T v="small" color="muted" style={{ marginLeft: 4 }}>
                {Number(product.ratingAvg).toFixed(1)} · {product.ratingCount} review{product.ratingCount === 1 ? "" : "s"}
              </T>
            </View>
          ) : null}

          {/* Price + quantity */}
          <View style={styles.priceRow}>
            <View style={{ flex: 1 }}>
              <Price product={product} size="lg" />
              {off > 0 ? (
                <T v="small" color="success" style={{ fontFamily: fonts.bodyBold }}>
                  You save {formatPkr(product.price - product.currentPrice)}
                </T>
              ) : null}
            </View>
            {product.inStock ? (
              <View style={[styles.stepper, { borderColor: c.line }]}>
                <Tap onPress={() => setQty((q) => Math.max(1, q - 1))} style={styles.step} accessibilityLabel="Less">
                  <Minus size={16} color={qty > 1 ? c.ink : c.muted} strokeWidth={2.4} />
                </Tap>
                <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: c.ink, minWidth: 22, textAlign: "center" }}>{qty}</Text>
                <Tap onPress={() => setQty((q) => Math.min(maxQty, q + 1))} style={styles.step} accessibilityLabel="More">
                  <Plus size={16} color={c.ink} strokeWidth={2.4} />
                </Tap>
              </View>
            ) : null}
          </View>

          {product.ageBands?.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 16 }}>
              {product.ageBands.map((band) => (
                <View key={band} style={[styles.age, { backgroundColor: c.sunken }]}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: c.inkSoft }}>Age {ageLabel(band)}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Perks */}
          <View style={[styles.perks, { borderColor: c.line }]}>
            {[
              { Icon: I.cash, title: "Cash on", sub: "delivery" },
              { Icon: I.truck, title: "Free delivery", sub: `over ${formatPkr(delivery.freeShippingAt)}` },
              { Icon: I.returns, title: "Easy", sub: "returns" },
            ].map(({ Icon, title, sub }, i) => (
              <View key={title} style={[styles.perk, i > 0 ? { borderLeftWidth: 1, borderColor: c.line } : null]}>
                <Icon size={22} color={c.brand} weight="duotone" />
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11.5, color: c.ink, textAlign: "center" }}>
                  {title}
                  {"\n"}
                  <Text style={{ fontFamily: fonts.bodySemi, color: c.muted }}>{sub}</Text>
                </Text>
              </View>
            ))}
          </View>

          <ProductActions product={product} />

          {product.highlights?.length ? (
            <View style={{ marginTop: 22, gap: 10 }}>
              <T v="heading">Why kids love it</T>
              {product.highlights.map((line) => (
                <View key={line} style={{ flexDirection: "row", gap: 10 }}>
                  <View style={[styles.check, { backgroundColor: c.successSoft }]}>
                    <Check size={12} color={c.success} strokeWidth={3} />
                  </View>
                  <T color="inkSoft" style={{ flex: 1 }}>
                    {line}
                  </T>
                </View>
              ))}
            </View>
          ) : null}

          {product.description ? (
            <View style={{ marginTop: 22 }}>
              <T v="heading">About this toy</T>
              <T color="inkSoft" style={{ marginTop: 6 }} numberOfLines={more ? undefined : 4}>
                {product.description}
              </T>
              <Tap onPress={() => setMore((value) => !value)} haptic={false} style={{ marginTop: 6, alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 13, color: c.brand }}>{more ? "Show less" : "Read more"}</Text>
              </Tap>
            </View>
          ) : null}
        </View>

        <ProductReviews product={product} reviews={data.reviews} otherReviews={data.otherReviews} />

        {data.related?.length ? (
          <View style={{ marginTop: 8, paddingTop: 24, backgroundColor: c.canvas, paddingBottom: 8 }}>
            <SectionHeader title="You may also like" />
            <ProductRow items={data.related} />
          </View>
        ) : null}
      </ScrollView>

      {/* Buy bar */}
      <View style={[styles.buyBar, { paddingBottom: Math.max(insets.bottom, 12), backgroundColor: c.tabBar, borderColor: c.line }, shadow(3)]}>
        {product.inStock ? (
          <>
            <Tap
              onPress={() => addToCart(false)}
              haptic={false}
              accessibilityLabel="Add to cart"
              style={[styles.buyBtn, { backgroundColor: added ? c.success : "#fbbf24" }]}
            >
              {added ? <Check size={18} color="#fff" strokeWidth={3} /> : <ShoppingCart size={18} color="#0f172a" strokeWidth={2.3} />}
              <Text style={[type.button, { color: added ? "#fff" : "#0f172a" }]}>{added ? "Added" : "Add to cart"}</Text>
            </Tap>
            <Shake ref={buyShake} style={{ flex: 1 }}>
              <Tap onPress={() => addToCart(true)} haptic={false} accessibilityLabel="Buy now" style={[styles.buyBtn, { overflow: "hidden" }]}>
                <LinearGradient colors={["#7c6cff", "#4f46e5"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <View style={{ zIndex: 1 }}>
                  <Zap size={17} color="#fff" fill="#fff" strokeWidth={2.2} />
                </View>
                <View style={{ zIndex: 1 }}>
                  <Text style={[type.button, { color: "#fff", lineHeight: 18 }]}>Buy now</Text>
                  <Text style={[type.caption, { color: "rgba(255,255,255,0.8)" }]}>{formatPkr((Number(product.currentPrice ?? product.price) || 0) * qty)}</Text>
                </View>
              </Tap>
            </Shake>
          </>
        ) : (
          <View style={[styles.buyBtn, { backgroundColor: c.sunken }]}>
            <Text style={[type.button, { color: c.muted }]}>Sold out</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function Tag({ bg, fg, label }) {
  const { fonts } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 10.5, letterSpacing: 0.5, color: fg }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  galleryTop: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" },
  dots: { position: "absolute", bottom: 38, alignSelf: "center", flexDirection: "row", gap: 5 },
  dot: { height: 6, borderRadius: 3 },
  sheet: { marginTop: -24, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 26 },
  thumb: { width: 54, height: 54, borderRadius: 12, borderWidth: 2, overflow: "hidden" },
  tag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
  stepper: { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderRadius: 14, height: 44 },
  step: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  age: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  perks: { flexDirection: "row", marginTop: 20, borderWidth: 1, borderRadius: 16, paddingVertical: 14 },
  perk: { flex: 1, alignItems: "center", gap: 6, paddingHorizontal: 4 },
  check: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", marginTop: 1 },
  buyBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  buyBtn: { flex: 1, height: 54, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
