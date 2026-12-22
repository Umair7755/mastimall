import { useState } from "react";
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Image } from "expo-image";
import { iconFor } from "../components/icons";
import { useTheme } from "../theme/ThemeProvider";
import { useRecentSearches } from "../store/wishlist";
import { AGE_BANDS, formatPkr } from "../lib/format";
import { productImage } from "../lib/api";
import { useSuggest } from "../lib/storeQueries";
import { type } from "../theme/tokens";
import { Chip, IconButton, T, Tap } from "../components/ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const ArrowLeft = iconFor("arrowLeft", "bold");
const ArrowUpRight = iconFor("arrowUpRight", "bold");
const Clock = iconFor("clock");
const Search = iconFor("search", "bold");
const X = iconFor("close", "bold");

const IDEAS = ["Remote control car", "Puzzle", "Doll", "Drone", "Learning", "Bubbles", "Wall decor", "Gift"];

export default function SearchScreen() {
  const { c, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const terms = useRecentSearches((state) => state.terms);
  const addTerm = useRecentSearches((state) => state.add);
  const clear = useRecentSearches((state) => state.clear);
  const suggest = useSuggest(text);
  const typing = text.trim().length >= 2;

  function go(term) {
    const value = String(term || "").trim();
    if (!value) return;
    addTerm(value);
    Keyboard.dismiss();
    router.push(`/products?q=${encodeURIComponent(value)}`);
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 8 }}>
      <View style={styles.top}>
        <IconButton icon={ArrowLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <View style={[styles.field, { backgroundColor: c.sunken, borderRadius: 14 }]}>
          <Search size={18} color={c.muted} strokeWidth={2.3} />
          <TextInput
            autoFocus
            value={text}
            onChangeText={setText}
            placeholder="Search toys, ages, brands…"
            placeholderTextColor={c.muted}
            returnKeyType="search"
            onSubmitEditing={() => go(text)}
            style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: c.ink, paddingVertical: 0, outlineStyle: "none" }}
          />
          {text ? (
            <Tap onPress={() => setText("")} accessibilityLabel="Clear">
              <X size={18} color={c.muted} />
            </Tap>
          ) : null}
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 24, width: "100%", maxWidth: 720, alignSelf: "center" }}>
        {typing ? (
          <View style={{ gap: 4 }}>
            <Tap onPress={() => go(text)} style={styles.suggest}>
              <View style={[styles.suggestIcon, { backgroundColor: c.brandSoft }]}>
                <Search size={17} color={c.brand} strokeWidth={2.4} />
              </View>
              <Text style={[type.label, { fontSize: 14.5, color: c.ink, flex: 1 }]} numberOfLines={1}>
                Search for “{text.trim()}”
              </Text>
              <ArrowUpRight size={17} color={c.muted} />
            </Tap>
            {(suggest.data || []).map((product) => (
              <Tap
                key={product.id}
                onPress={() => {
                  addTerm(text);
                  Keyboard.dismiss();
                  router.push(`/product/${product.slug}`);
                }}
                style={styles.suggest}
              >
                <View style={[styles.suggestThumb, { backgroundColor: c.sunken }]}>
                  {productImage(product) ? <Image source={{ uri: productImage(product) }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : null}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[type.cardTitle, { color: c.ink }]} numberOfLines={1}>
                    {product.title}
                  </Text>
                  <Text style={[type.caption, { color: c.muted }]} numberOfLines={1}>
                    {[product.category?.name, product.brand].filter(Boolean).join(" · ") || "Masti Mall"}
                  </Text>
                </View>
                <Text style={[type.price, { fontSize: 14, color: product.currentPrice < product.price ? c.sale : c.ink }]}>{formatPkr(product.currentPrice ?? product.price)}</Text>
              </Tap>
            ))}
            {suggest.isFetching && !suggest.data?.length ? <Text style={[type.caption, { color: c.muted, paddingVertical: 8 }]}>Looking…</Text> : null}
          </View>
        ) : null}

        {terms.length ? (
          <View style={{ gap: 10 }}>
            <View style={styles.headRow}>
              <T v="heading">Recent</T>
              <Tap onPress={clear}>
                <T v="small" color="muted" style={{ fontFamily: fonts.bodyBold }}>
                  Clear
                </T>
              </Tap>
            </View>
            {terms.map((term) => (
              <Tap key={term} onPress={() => go(term)} style={styles.recent}>
                <Clock size={16} color={c.muted} />
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 15, color: c.ink, flex: 1 }}>{term}</Text>
              </Tap>
            ))}
          </View>
        ) : null}

        <View style={{ gap: 12 }}>
          <T v="heading">Popular ideas</T>
          <View style={styles.wrap}>
            {IDEAS.map((idea) => (
              <Chip key={idea} label={idea} onPress={() => go(idea)} />
            ))}
          </View>
        </View>

        <View style={{ gap: 12 }}>
          <T v="heading">By age</T>
          <View style={styles.wrap}>
            {AGE_BANDS.map((band) => (
              <Chip key={band.id} label={`${band.label} · ${band.hint}`} icon={band.emoji} onPress={() => router.push(`/products?department=toys&age=${band.id}`)} />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20 },
  field: { flex: 1, height: 48, borderWidth: 0, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  headRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  recent: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  suggest: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  suggestIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  suggestThumb: { width: 44, height: 44, borderRadius: 12, overflow: "hidden" },
});
