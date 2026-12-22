import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { iconFor } from "../icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { formatPkr } from "../../lib/format";
import { T, Tap } from "../ui";
import { Row, Switch } from "./parts";

// Phosphor icons (duotone) with lucide-style props.
const Coins = iconFor("coinStack");
const Gamepad2 = iconFor("game");
const Truck = iconFor("truck");

/** Primary call to action: the brand gradient used by the product page's buy bar. */
export function GradientButton({ label, sublabel, onPress, disabled, loading, icon: Icon, style }) {
  const { c } = useTheme();
  return (
    <Tap
      onPress={onPress}
      disabled={disabled || loading}
      haptic="medium"
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.cta, { overflow: "hidden", backgroundColor: disabled ? c.sunken : undefined }, style]}
    >
      {!disabled ? <LinearGradient colors={["#7c6cff", "#4f46e5"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
      <View style={styles.ctaInner}>
        {loading ? <ActivityIndicator color="#fff" /> : Icon ? <Icon size={18} color={disabled ? c.muted : "#fff"} strokeWidth={2.3} /> : null}
        <View style={{ alignItems: "center" }}>
          <Text style={[type.button, { color: disabled ? c.muted : "#fff", lineHeight: 19 }]}>{label}</Text>
          {sublabel ? <Text style={[type.caption, { color: disabled ? c.muted : "rgba(255,255,255,0.82)" }]}>{sublabel}</Text> : null}
        </View>
      </View>
    </Tap>
  );
}

/** Returning customer: their welcome-back reward, or why it is kept for later (website LoyaltyBanner). */
export function LoyaltyBanner({ loyalty }) {
  const { c } = useTheme();
  if (!loyalty || !(loyalty.amount > 0)) return null;
  const until = loyalty.expiresAt
    ? new Date(loyalty.expiresAt).toLocaleDateString("en-PK", { day: "numeric", month: "short", timeZone: "Asia/Karachi" })
    : "";
  return (
    <View style={[styles.loyalty, { backgroundColor: loyalty.applied ? c.successSoft : c.surface, borderColor: loyalty.applied ? c.success : c.line }]}>
      <View style={[styles.loyaltyIcon, { backgroundColor: c.surface }]}>
        <Text style={{ fontSize: 22 }}>🎉</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.cardTitle, { fontSize: 14.5, lineHeight: 19, color: c.ink }]}>
          {loyalty.applied
            ? `Welcome back! ${loyalty.percent}% off: you save ${formatPkr(loyalty.amount)}`
            : `Your ${loyalty.percent}% welcome-back reward is saved`}
        </Text>
        <T v="small" color="muted" style={{ fontFamily: type.body.fontFamily }}>
          {loyalty.applied
            ? `Thank you for shopping with us again. Up to ${formatPkr(loyalty.maxAmount)} off, already in your total.`
            : `The advance-payment discount saves you more on this order, so we used that. Your reward stays for your next order${until ? ` (until ${until})` : ""}.`}
        </T>
      </View>
    </View>
  );
}

/** Play & Earn credits: a switch when they can be used, a hint when the order is too small. */
export function CreditsCard({ credits, subtotal, on, onChange, onPlay }) {
  const { c } = useTheme();
  const amber = c.scheme === "dark" ? c.sun : "#b45309";
  if (!credits || !credits.enabled) return null;
  if (credits.balance <= 0) {
    return (
      <Tap onPress={onPlay} scaleTo={0.98} haptic="light">
        <View style={[styles.credits, { backgroundColor: c.accentSoft }]}>
          <Gamepad2 size={18} color={amber} strokeWidth={2.2} />
          <Text style={[type.label, { flex: 1, color: c.ink }]}>Kids can play games to win credits for the next order</Text>
        </View>
      </Tap>
    );
  }
  if (credits.usable <= 0) {
    const more = Math.max(0, credits.minOrder - subtotal);
    return (
      <View style={[styles.credits, { backgroundColor: c.accentSoft }]}>
        <Coins size={18} color={amber} strokeWidth={2.2} />
        <Text style={[type.body, { flex: 1, fontSize: 12.5, lineHeight: 18, color: c.ink }]}>
          You have <Text style={{ fontFamily: type.label.fontFamily }}>{formatPkr(credits.balance)}</Text> game credits. They work on orders of{" "}
          {formatPkr(credits.minOrder)} or more{more > 0 ? ` (add ${formatPkr(more)} more)` : ""}.
        </Text>
      </View>
    );
  }
  return (
    <Tap onPress={() => onChange(!on)} scaleTo={0.98} accessibilityRole="switch" accessibilityState={{ checked: on }}>
      <View style={[styles.credits, { backgroundColor: c.accentSoft, borderWidth: 1.5, borderColor: on ? c.sun : "transparent" }]}>
        <View style={[styles.coin, { backgroundColor: c.sun }]}>
          <Coins size={17} color="#422006" strokeWidth={2.4} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[type.cardTitle, { fontSize: 14, color: c.ink }]}>Use my game credits</Text>
          <Text style={[type.caption, { fontSize: 12, color: amber }]}>
            Save {formatPkr(credits.usable)} · you have {formatPkr(credits.balance)} (up to {credits.maxPercent}% of toys)
          </Text>
        </View>
        <Switch on={on} color={c.sunDeep} />
      </View>
    </Tap>
  );
}

/** Products in the order with the server's line totals. */
export function OrderLines({ items, quote }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 14 }}>
      {items.map((item) => {
        const line = quote?.lines?.find((entry) => entry.productId === item.productId);
        return (
          <View key={item.productId} style={styles.line}>
            <View style={[styles.thumb, { backgroundColor: c.sunken }]}>
              <View style={[StyleSheet.absoluteFill, { borderRadius: 12, overflow: "hidden", alignItems: "center", justifyContent: "center" }]}>
                {item.image ? <Image source={{ uri: item.image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Text style={{ fontSize: 22 }}>🧸</Text>}
              </View>
              <View style={[styles.qty, { backgroundColor: c.ink, borderColor: c.surface }]}>
                <Text style={[type.badge, { letterSpacing: 0, color: c.canvas }]}>{item.qty}</Text>
              </View>
            </View>
            <Text numberOfLines={2} style={[type.cardTitle, { flex: 1, fontFamily: "Nunito_600SemiBold", fontSize: 13, color: c.ink }]}>
              {item.title}
            </Text>
            <Text style={[type.price, { fontSize: 13.5, color: c.ink }]}>
              {line ? formatPkr(line.lineTotal) : formatPkr(item.currentPrice * item.qty)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Free-delivery progress from the admin's amount (quote.freeShippingAt). */
export function DeliveryMeter({ subtotal, freeAt }) {
  const { c } = useTheme();
  if (!freeAt) return null;
  const left = Math.max(0, freeAt - subtotal);
  const progress = Math.min(1, subtotal / freeAt);
  return (
    <View style={[styles.meter, { backgroundColor: left ? c.brandSoft : c.successSoft }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Truck size={16} color={left ? c.brand : c.success} strokeWidth={2.2} />
        <Text style={[type.label, { flex: 1, color: c.ink }]}>
          {left ? (
            <>
              Add <Text style={{ fontFamily: type.price.fontFamily, color: c.brand }}>{formatPkr(left)}</Text> more for free delivery
            </>
          ) : (
            "Free delivery unlocked 🎉"
          )}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: c.surface }]}>
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: left ? c.brand : c.success }]} />
      </View>
    </View>
  );
}

/** Subtotal, discounts, credits, delivery, total, and the pay-now / on-delivery split. */
export function Totals({ quote, wantsAdvance }) {
  const { c } = useTheme();
  const loyalty = quote?.loyalty;
  const discount = quote?.discountAmount ?? 0;
  const credit = quote?.creditAmount ?? 0;
  return (
    <View style={{ gap: 9 }}>
      <Row label="Subtotal" value={quote ? formatPkr(quote.subtotal) : "…"} />
      {discount > 0 ? (
        <Row
          tone="success"
          label={loyalty?.applied ? `Welcome back (${loyalty.percent}% off)` : `Advance discount (${quote.discountPercent || 0}%)`}
          value={`−${formatPkr(discount)}`}
        />
      ) : null}
      {credit > 0 ? <Row tone="sun" label="Game credits" value={`−${formatPkr(credit)}`} /> : null}
      <Row label="Delivery" value={quote ? (quote.fee === 0 ? "Free" : formatPkr(quote.fee)) : "…"} tone={quote?.fee === 0 ? "success" : undefined} />
      <View style={[styles.divider, { backgroundColor: c.line }]} />
      <View style={styles.totalRow}>
        <Text style={[type.sectionTitle, { fontSize: 17, color: c.ink }]}>Total</Text>
        <Text style={[type.priceLg, { color: c.ink }]}>{quote ? formatPkr(quote.total) : "…"}</Text>
      </View>
      {wantsAdvance && quote ? (
        <View style={[styles.split, { backgroundColor: c.successSoft }]}>
          <Row label="Pay now" value={formatPkr(quote.advanceAmount)} strong />
          <Row label="On delivery" value={formatPkr(quote.balanceAmount)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cta: { height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  ctaInner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingHorizontal: 18, zIndex: 1 },
  loyalty: { flexDirection: "row", gap: 12, padding: 13, borderRadius: 18, borderWidth: 1, alignItems: "flex-start" },
  loyaltyIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  credits: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 16 },
  coin: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 52, height: 52, borderRadius: 12 },
  qty: { position: "absolute", top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  meter: { padding: 12, borderRadius: 14, gap: 9 },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 3 },
  divider: { height: 1, marginVertical: 2 },
  totalRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  split: { padding: 12, borderRadius: 14, gap: 6 },
});
