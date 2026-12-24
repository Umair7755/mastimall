import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ArrowRight, ChevronDown, ChevronRight, Search } from "../../components/glyphs";
import { useTheme } from "../../theme/ThemeProvider";
import { RING_COLORS_DARK, bubbleColor, tilePalette, type } from "../../theme/tokens";
import { useDepartments } from "../../lib/queries";
import { IconButton, Skeleton, T, Tap } from "../../components/ui";
import { TAB_BAR_SPACE } from "../../components/TabBar";

export default function ShopScreen() {
  const { c, fonts, radius, shadow, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const departments = useDepartments();
  const [picked, setPicked] = useState(null);
  const [open, setOpen] = useState(null);

  const list = useMemo(() => departments.data || [], [departments.data]);
  const current = list.find((d) => d.slug === picked) || list[0];
  const categories = (current?.categories || []).filter((cat) => cat.active !== false && !cat.parentId);
  const contentWidth = Math.min(width, 560) - 40;
  const tileWidth = (contentWidth - 12) / 2;
  const rows = [];
  categories.forEach((cat, i) => {
    const children = (cat.children || []).filter((child) => child.active !== false);
    if (i % 2 === 0) rows.push([]);
    rows[rows.length - 1].push({ cat, i, children });
  });

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <T v="hero">Shop</T>
        <IconButton icon={Search} label="Search" onPress={() => router.push("/search")} />
      </View>

      {/* Department switch */}
      <View style={[styles.switch, { backgroundColor: c.sunken, borderRadius: radius.pill }]}>
        {(departments.isLoading ? [{ id: "a", name: "Toys" }, { id: "b", name: "Decor" }] : list).map((d) => {
          const active = current?.id === d.id;
          return (
            <Tap
              key={d.id}
              onPress={() => {
                setPicked(d.slug);
                setOpen(null);
              }}
              style={[styles.switchItem, { borderRadius: radius.pill, backgroundColor: active ? c.surface : "transparent" }, active ? shadow(1) : null]}
            >
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: active ? c.ink : c.muted }}>
                {d.slug === "decor" ? "🪴 " : d.slug === "toys" ? "🧸 " : ""}
                {d.name}
              </Text>
            </Tap>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: TAB_BAR_SPACE + insets.bottom }} showsVerticalScrollIndicator={false}>
        {current ? (
          <Tap
            scaleTo={0.985}
            onPress={() => router.push(`/products?department=${current.slug}`)}
            style={[styles.all, { backgroundColor: c.brandSoft, borderRadius: radius.lg }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 10.5, color: c.brand, letterSpacing: 1 }}>EVERYTHING IN</Text>
              <Text style={{ fontFamily: fonts.display, fontSize: 20, color: c.ink }}>{current.name}</Text>
            </View>
            <View style={[styles.allArrow, { backgroundColor: c.brand }]}>
              <ArrowRight size={18} color="#fff" strokeWidth={2.4} />
            </View>
          </Tap>
        ) : null}

        <View style={[styles.grid, { width: contentWidth, alignSelf: "center" }]}>
          {departments.isLoading
            ? [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} style={{ width: tileWidth, height: 120, borderRadius: radius.lg }} />)
            : rows.map((row, r) => {
                const openCat = row.find(({ cat }) => cat.id === open);
                return (
                  <View key={r} style={{ width: "100%", gap: 10 }}>
                    <View style={styles.row}>
                      {row.map(({ cat, i, children }) => {
                        const color = cat.color || tilePalette[i % tilePalette.length];
                        const expanded = open === cat.id;
                        return (
                          <Tap
                            key={cat.id}
                            scaleTo={0.97}
                            onPress={() =>
                              children.length
                                ? setOpen(expanded ? null : cat.id)
                                : router.push(`/products?department=${current.slug}&category=${cat.slug}`)
                            }
                            style={[
                              styles.tile,
                              { width: tileWidth, borderRadius: radius.lg, borderWidth: 1.5 },
                              isDark ? { backgroundColor: c.surface, borderColor: c.line } : { backgroundColor: bubbleColor(color, c), borderColor: "transparent" },
                              expanded ? { borderColor: c.brand } : null,
                            ]}
                          >
                            {isDark ? (
                              <View style={[styles.tileRing, { borderColor: RING_COLORS_DARK[i % RING_COLORS_DARK.length], backgroundColor: c.sunken }]}>
                                <Text style={{ fontSize: 22 }}>{cat.emoji || "🎁"}</Text>
                              </View>
                            ) : (
                              <Text style={styles.tileEmoji}>{cat.emoji || "🎁"}</Text>
                            )}
                            <Text numberOfLines={2} style={[type.cardTitle, { fontSize: 14, lineHeight: 18, color: c.ink }]}>
                              {cat.name}
                            </Text>
                            {children.length ? (
                              <View style={[styles.tileMeta, { backgroundColor: expanded ? c.brand : isDark ? c.sunken : "rgba(255,255,255,0.7)" }]}>
                                <Text style={[type.caption, { fontSize: 11, color: expanded ? c.onBrand : c.inkSoft }]}>{children.length} types</Text>
                                <ChevronDown size={13} color={expanded ? c.onBrand : c.inkSoft} strokeWidth={2.6} style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }} />
                              </View>
                            ) : null}
                          </Tap>
                        );
                      })}
                    </View>
                    {openCat ? (
                      <SubPanel
                        cat={openCat.cat}
                        items={openCat.children}
                        left={row.indexOf(openCat) === 0}
                        tileWidth={tileWidth}
                        width={contentWidth}
                        department={current.slug}
                      />
                    ) : null}
                  </View>
                );
              })}
        </View>
      </ScrollView>
    </View>
  );
}

/** First emoji of a label like "🏎️🎮" (keeps skin tones, joiners and variation marks together). */
function firstEmoji(text) {
  const chars = Array.from(text || "");
  if (!chars.length) return "🎁";
  let out = chars[0];
  for (let k = 1; k < chars.length; k++) {
    const code = chars[k].codePointAt(0);
    const joins = code === 0xfe0f || code === 0x20e3 || (code >= 0x1f3fb && code <= 0x1f3ff);
    if (joins) out += chars[k];
    else if (code === 0x200d && chars[k + 1]) { out += chars[k] + chars[k + 1]; k++; }
    else break;
  }
  return out;
}

/** Subcategories of the open tile: a card under its row, pointing at the tile, two per line. */
function SubPanel({ cat, items, left, tileWidth, width, department }) {
  const { c, radius, isDark, shadow } = useTheme();
  const inner = width - 26; // padding 12 + border 1, each side
  const itemWidth = Math.floor((inner - 8) / 2);
  const go = (slug) => router.push(`/products?department=${department}&category=${slug}`);
  return (
    <View style={[styles.panel, { backgroundColor: c.surface, borderColor: isDark ? c.line : "rgba(91,76,240,0.18)", borderRadius: radius.lg }, shadow(1)]}>
      <View style={[styles.pointer, { left: left ? tileWidth / 2 - 8 : width - tileWidth / 2 - 8, backgroundColor: c.surface, borderColor: isDark ? c.line : "rgba(91,76,240,0.18)" }]} />
      <Tap haptic={false} onPress={() => go(cat.slug)} style={[styles.panelHead, { backgroundColor: c.brandSoft, borderRadius: 14 }]}>
        <Text style={{ fontSize: 18 }}>{cat.emoji || "✨"}</Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={[type.cardTitle, { color: c.ink }]}>All {cat.name}</Text>
          <Text style={[type.caption, { color: c.muted }]}>{items.length} types inside</Text>
        </View>
        <View style={[styles.panelGo, { backgroundColor: c.brand }]}>
          <ArrowRight size={15} color={c.onBrand} strokeWidth={2.6} />
        </View>
      </Tap>
      <View style={styles.subGrid}>
        {items.map((child, k) => {
          const tone = child.color || tilePalette[(k + 2) % tilePalette.length];
          return (
            <Tap
              key={child.id || child.slug}
              haptic={false}
              scaleTo={0.97}
              onPress={() => go(child.slug)}
              style={[styles.sub, { width: itemWidth, backgroundColor: isDark ? c.sunken : c.canvas, borderColor: c.line }]}
            >
              <View style={[styles.subEmoji, { flexShrink: 0 }, { backgroundColor: isDark ? c.surface : bubbleColor(tone, c) }]}>
                <Text style={{ fontSize: 16 }}>{firstEmoji(child.emoji)}</Text>
              </View>
              <Text numberOfLines={3} style={[type.label, { flex: 1, color: c.ink, fontSize: 12.5, lineHeight: 16 }]}>
                {child.name}
              </Text>
              <ChevronRight size={14} color={c.muted} strokeWidth={2.4} style={{ flexShrink: 0 }} />
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12 },
  switch: { flexDirection: "row", marginHorizontal: 20, padding: 4, gap: 4 },
  switchItem: { flex: 1, height: 40, alignItems: "center", justifyContent: "center" },
  all: { flexDirection: "row", alignItems: "center", padding: 18 },
  allArrow: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  grid: { gap: 12, marginTop: 16 },
  row: { flexDirection: "row", gap: 12 },
  panel: { padding: 12, gap: 10, borderWidth: 1, marginTop: 2 },
  pointer: { position: "absolute", top: -8, width: 16, height: 16, borderTopWidth: 1, borderLeftWidth: 1, transform: [{ rotate: "45deg" }] },
  panelHead: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
  panelGo: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  subGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sub: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, paddingVertical: 8, paddingLeft: 8, paddingRight: 8, borderRadius: 14, borderWidth: 1 },
  subEmoji: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  tile: { minHeight: 146, padding: 14, gap: 2 },
  tileEmoji: { fontSize: 28, marginBottom: 8 },
  tileRing: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderStyle: "dashed", alignItems: "center", justifyContent: "center", marginBottom: 10 },
  tileMeta: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 3, marginTop: 6, height: 22, paddingHorizontal: 8, borderRadius: 11 },
});
