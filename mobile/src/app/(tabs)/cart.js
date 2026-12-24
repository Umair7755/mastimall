import { FlatList, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Minus, Plus } from "../../components/glyphs";
import { I } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { useCart, cartSubtotal } from "../../store/cart";
import { formatPkr } from "../../lib/format";
import { Button, EmptyState, T, Tap } from "../../components/ui";
import { TAB_BAR_HEIGHT } from "../../components/TabBar";
import { FreeDeliveryMeter } from "../../components/FreeDeliveryMeter";
import { useCheckoutDraft, useCheckoutSettings, useQuote } from "../../lib/checkout";

/** Stock and availability per cart line, re-checked by the server (same /quote as the website). */
function lineIssue(item, quote) {
  if (!quote) return null;
  const line = quote.lines?.find((entry) => entry.productId === item.productId);
  if (!line) return { text: "No longer available", fixQty: 0 };
  if (line.stock < item.qty) return line.stock > 0 ? { text: `Only ${line.stock} left`, fixQty: line.stock } : { text: "Sold out right now", fixQty: 0 };
  return null;
}

export default function CartScreen() {
  const { c, fonts, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const items = useCart((state) => state.items);
  const setQty = useCart((state) => state.setQty);
  const remove = useCart((state) => state.remove);
  const localSubtotal = useCart(cartSubtotal);
  const { data: settings } = useCheckoutSettings();
  const draftCity = useCheckoutDraft((state) => state.draft?.city || "");
  const { data: quote } = useQuote({ items, city: draftCity || "Other" });
  // Server prices once known (a sale may have started or ended since the toy was added).
  const subtotal = quote?.subtotal ?? localSubtotal;
  const FREE_DELIVERY_AT = quote?.freeShippingAt || settings?.freeShippingAt || 3000;
  const issues = quote ? items.map((item) => lineIssue(item, quote)).filter(Boolean) : [];
  const savings = items.reduce((sum, item) => sum + Math.max(0, item.price - item.currentPrice) * item.qty, 0);
  const left = Math.max(0, FREE_DELIVERY_AT - subtotal);
  const units = items.reduce((s, i) => s + i.qty, 0);
  const barBottom = TAB_BAR_HEIGHT + Math.max(insets.bottom, 8);

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <T v="hero">Cart</T>
        {items.length ? (
          <T v="small" color="muted" style={{ marginBottom: 5 }}>
            {units} item{units === 1 ? "" : "s"}
          </T>
        ) : null}
      </View>

      {!items.length ? (
        <EmptyState
          emoji="🛍️"
          title="Your cart is empty"
          text="Tap + on any toy to add it here."
          action="Start shopping"
          onAction={() => router.push("/(tabs)/shop")}
        />
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => item.productId}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: barBottom + 190 }}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={{ marginBottom: 6 }}>
                <FreeDeliveryMeter subtotal={subtotal} freeAt={FREE_DELIVERY_AT} />
              </View>
            }
            ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: c.line }} />}
            renderItem={({ item }) => (
              <View style={styles.line}>
                <Tap onPress={() => router.push(`/product/${item.slug}`)} style={[styles.thumb, { backgroundColor: c.sunken }]}>
                  {item.image ? <Image source={{ uri: item.image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Text style={{ fontSize: 30 }}>🧸</Text>}
                </Tap>
                <View style={{ flex: 1, justifyContent: "space-between" }}>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={2} style={{ fontFamily: fonts.bodySemi, fontSize: 13.5, lineHeight: 18, color: c.ink }}>
                        {item.title}
                      </Text>
                      {lineIssue(item, quote) ? (
                        <Tap
                          onPress={() => {
                            const issue = lineIssue(item, quote);
                            if (issue.fixQty > 0) setQty(item.productId, issue.fixQty);
                            else remove(item.productId);
                          }}
                          haptic="light"
                          style={[styles.issue, { backgroundColor: c.saleSoft }]}
                        >
                          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11.5, color: c.sale }}>
                            {lineIssue(item, quote).text} · {lineIssue(item, quote).fixQty > 0 ? `Set to ${lineIssue(item, quote).fixQty}` : "Remove"}
                          </Text>
                        </Tap>
                      ) : null}
                    </View>
                    <Tap onPress={() => remove(item.productId)} style={styles.trash} accessibilityLabel="Remove">
                      <I.trash size={18} color={c.muted} weight="duotone" />
                    </Tap>
                  </View>
                  <View style={styles.lineFooter}>
                    <View>
                      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: c.ink }}>{formatPkr(item.currentPrice * item.qty)}</Text>
                      {item.price > item.currentPrice ? (
                        <Text style={{ fontFamily: fonts.bodySemi, fontSize: 11.5, color: c.muted, textDecorationLine: "line-through" }}>
                          {formatPkr(item.price * item.qty)}
                        </Text>
                      ) : null}
                    </View>
                    <View style={[styles.stepper, { borderColor: c.line, backgroundColor: c.surface }]}>
                      <Tap onPress={() => setQty(item.productId, item.qty - 1)} style={styles.step} accessibilityLabel="Less">
                        <Minus size={14} color={c.ink} strokeWidth={2.4} />
                      </Tap>
                      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: c.ink, minWidth: 20, textAlign: "center" }}>{item.qty}</Text>
                      <Tap onPress={() => setQty(item.productId, item.qty + 1)} style={styles.step} accessibilityLabel="More">
                        <Plus size={14} color={c.ink} strokeWidth={2.4} />
                      </Tap>
                    </View>
                  </View>
                </View>
              </View>
            )}
          />

          <View style={[styles.summary, { backgroundColor: c.surface, borderColor: c.line, bottom: barBottom }, shadow(2)]}>
            <View style={styles.row}>
              <T color="muted">Subtotal</T>
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: c.ink }}>{formatPkr(subtotal)}</Text>
            </View>
            {savings > 0 ? (
              <View style={styles.row}>
                <T color="muted">You save</T>
                <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: c.success }}>−{formatPkr(savings)}</Text>
              </View>
            ) : null}
            <View style={styles.row}>
              <T color="muted">Delivery</T>
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: left ? c.ink : c.success }}>{left ? "At checkout" : "Free"}</Text>
            </View>
            {issues.length ? (
              <T v="small" color="sale" style={{ textAlign: "center" }}>
                Fix {issues.length === 1 ? "the item" : `${issues.length} items`} marked in red to check out.
              </T>
            ) : null}
            <Button
              label={`Checkout · ${formatPkr(subtotal)}`}
              variant="brand"
              disabled={issues.length > 0}
              onPress={() => router.push("/checkout")}
              style={{ marginTop: 4 }}
            />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 }}>
              <I.shield size={14} color={c.success} weight="duotone" />
              <T v="tiny" color="muted">
                Cash on delivery available
              </T>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 14 },
  line: { flexDirection: "row", paddingVertical: 14, gap: 14 },
  thumb: { width: 86, height: 86, borderRadius: 14, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  lineFooter: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: 8 },
  stepper: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 12, height: 34 },
  step: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  issue: { alignSelf: "flex-start", marginTop: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  trash: { width: 28, height: 28, alignItems: "center", justifyContent: "center", marginTop: -4, marginRight: -6 },
  summary: {
    position: "absolute",
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    gap: 8,
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
