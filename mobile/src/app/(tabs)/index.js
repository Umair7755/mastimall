import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Heart } from "../../components/glyphs";
import { I, iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { useDepartments, useHero, useProductRow, useSaleBanner } from "../../lib/queries";
import { SaleBanner } from "../../components/home/SaleBanner";
import { AGE_BANDS } from "../../lib/format";
import { HeroCarousel } from "../../components/HeroCarousel";
import { ProductRow } from "../../components/ProductRow";
import { ProductCard, cardHeight } from "../../components/ProductCard";
import { CategoryRail } from "../../components/CategoryRail";
import { ThemeQuickToggle } from "../../components/ThemeToggle";
import { IconButton, Logo, SectionHeader, Skeleton, Tap } from "../../components/ui";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { useWishlist } from "../../store/wishlist";
import { HomeExtras } from "../../components/home/HomeExtras";

const Gamepad = iconFor("game");

export default function HomeScreen() {
  const { c, fonts, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const wishCount = useWishlist((state) => state.items.length);

  const hero = useHero();
  const saleBanner = useSaleBanner();
  const departments = useDepartments();
  const deals = useProductRow({ onSale: 1, sort: "popular" });
  const fresh = useProductRow({ sort: "new" });
  const popular = useProductRow({ sort: "popular" }, 10);

  const gridWidth = (Math.min(width, 560) - 32 - 12) / 2;
  const decor = (departments.data || []).find((d) => d.slug === "decor");

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={{ paddingTop: saleBanner.data ? 0 : insets.top + 6, paddingBottom: TAB_BAR_SPACE + insets.bottom }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.muted} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Sale banner first, like the top of the website. */}
      {saleBanner.data ? (
        <View style={{ marginBottom: 10 }}>
          <SaleBanner banner={saleBanner.data} topInset={insets.top} />
        </View>
      ) : null}

      {/* Header */}
      <View style={styles.header}>
        <Logo height={44} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <IconButton icon={Gamepad} label="Play games & earn credits" iconColor={c.brand} onPress={() => router.push("/play")} />
          <ThemeQuickToggle />
          <IconButton
            icon={Heart}
            label="Wishlist"
            badge={wishCount ? String(wishCount > 9 ? "9+" : wishCount) : null}
            onPress={() => router.push("/wishlist")}
          />
        </View>
      </View>

      {/* Search */}
      <Tap scaleTo={0.985} haptic={false} onPress={() => router.push("/search")} style={[styles.search, { backgroundColor: c.sunken }]}>
        <I.search size={19} color={c.muted} weight="duotone" />
        <Text style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: 14.5, color: c.muted }}>Search toys, gifts, decor…</Text>
      </Tap>

      {/* Categories, then banners: the same order as the website */}
      <View style={{ marginTop: 16 }}>
        <CategoryRail departments={departments.data} loading={departments.isLoading} />
      </View>

      <View style={{ marginTop: 18 }}>
        <HeroCarousel slides={hero.data} loading={hero.isLoading} />
      </View>

      {/* Deals */}
      {deals.isLoading || deals.data?.length ? (
        <View style={{ marginTop: 28 }}>
          <SectionHeader title="Hot deals" emoji="🔥" action="See all" onAction={() => router.push("/products?onSale=1")} />
          <ProductRow items={deals.data} loading={deals.isLoading} />
        </View>
      ) : null}

      {/* Shop by age */}
      <View style={{ marginTop: 28 }}>
        <SectionHeader title="Shop by age" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
          {AGE_BANDS.map((band) => (
            <Tap
              key={band.id}
              onPress={() => router.push(`/products?department=toys&age=${band.id}`)}
              style={[styles.age, { backgroundColor: c.surface, borderColor: c.line }]}
            >
              <Text style={{ fontSize: 24 }}>{band.emoji}</Text>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, color: c.ink, marginTop: 6 }}>{band.label}</Text>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: 11, color: c.muted }}>{band.hint}</Text>
            </Tap>
          ))}
        </ScrollView>
      </View>

      {/* Advance pay promo */}
      <Tap scaleTo={0.985} onPress={() => router.push("/products")} style={{ marginHorizontal: 20, marginTop: 28 }}>
        <LinearGradient
          colors={isDark ? ["#2b2466", "#3d33a8"] : ["#3a2fb8", "#5b4cf0"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.promo}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 10.5, letterSpacing: 1, color: "rgba(255,255,255,0.7)" }}>PAY IN ADVANCE</Text>
            <Text style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 23, color: "#fff" }}>
              Save up to <Text style={{ color: c.sun }}>15%</Text> on your order
            </Text>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, lineHeight: 16, color: "rgba(255,255,255,0.75)" }}>
              JazzCash or EasyPaisa, at checkout
            </Text>
          </View>
          <View style={styles.promoBadge}>
            <Text style={{ fontFamily: fonts.display, fontSize: 22, color: "#17171c" }}>15%</Text>
            <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 9, color: "#17171c", marginTop: -3 }}>OFF</Text>
          </View>
        </LinearGradient>
      </Tap>

      {/* New arrivals */}
      {fresh.isLoading || fresh.data?.length ? (
        <View style={{ marginTop: 28 }}>
          <SectionHeader title="Just landed" emoji="✨" action="See all" onAction={() => router.push("/products?sort=new")} />
          <ProductRow items={fresh.data} loading={fresh.isLoading} />
        </View>
      ) : null}

      {/* Decor */}
      {decor ? (
        <Tap scaleTo={0.985} onPress={() => router.push("/products?department=decor")} style={[styles.decor, { backgroundColor: c.tealSoft }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 10.5, letterSpacing: 1, color: isDark ? "#5eead4" : "#0f766e" }}>HOME DECOR</Text>
            <Text style={{ fontFamily: fonts.display, fontSize: 18, color: c.ink }}>Make home happy</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: c.inkSoft }}>Shop {decor.name}</Text>
              <ArrowRight size={14} color={c.inkSoft} strokeWidth={2.4} />
            </View>
          </View>
          <Text style={{ fontSize: 46 }}>🪴</Text>
        </Tap>
      ) : null}

      {/* Popular grid */}
      <View style={{ marginTop: 28 }}>
        <SectionHeader title="Parents' favourites" action="See all" onAction={() => router.push("/products?sort=popular")} />
        <View style={styles.grid}>
          {popular.isLoading
            ? [0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ width: gridWidth, height: cardHeight(gridWidth), borderRadius: 20 }} />)
            : (popular.data || []).map((product) => <ProductCard key={product.id} product={product} width={gridWidth} />)}
        </View>
      </View>

      <HomeExtras />

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20 },
  search: {
    marginHorizontal: 20,
    marginTop: 14,
    height: 48,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  cat: { width: 74, alignItems: "center", gap: 7 },
  catBubble: { width: 62, height: 62, borderRadius: 31, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  age: { width: 96, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1 },
  promo: { flexDirection: "row", alignItems: "center", paddingVertical: 18, paddingLeft: 20, paddingRight: 16, gap: 14, borderRadius: 22 },
  promoBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#fbbf24",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-8deg" }],
  },
  decor: { flexDirection: "row", alignItems: "center", marginHorizontal: 20, marginTop: 28, paddingVertical: 18, paddingHorizontal: 20, borderRadius: 22 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, paddingHorizontal: 16 },
});
