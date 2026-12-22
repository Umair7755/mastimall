import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { iconFor } from "../icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { assetUrl } from "../../lib/api";
import { Tap } from "../ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const BadgeCheck = iconFor("verified", "fill");
const Star = iconFor("star", "regular");

export function Stars({ value = 0, size = 14, gap = 2 }) {
  const { c } = useTheme();
  const rounded = Math.round(Number(value) || 0);
  return (
    <View style={{ flexDirection: "row", gap }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} color={n <= rounded ? c.sunDeep : c.line} fill={n <= rounded ? c.sun : "transparent"} strokeWidth={2} />
      ))}
    </View>
  );
}

function formatDate(value) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

function initials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "M";
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

const AVATARS = ["#5b4cf0", "#f97316", "#10b981", "#ec4899", "#0ea5e9", "#8b5cf6"];

/** One customer review, as on the website: stars, title, text, name · city, Verified, optional product link. */
export function ReviewCard({ review, showProduct, style }) {
  const { c, shadow } = useTheme();
  const product = showProduct ? review.product : null;
  const avatar = AVATARS[(review.name || "").length % AVATARS.length];
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }, shadow(1), style]}>
      <View style={styles.rowBetween}>
        <Stars value={review.rating} size={14} />
        <Text style={[type.caption, { color: c.muted }]}>{formatDate(review.createdAt)}</Text>
      </View>
      {review.title ? <Text style={[type.cardTitle, { fontSize: 14.5, color: c.ink, marginTop: 8 }]}>{review.title}</Text> : null}
      <Text style={[type.body, { color: c.inkSoft, marginTop: review.title ? 3 : 8 }]}>{review.text}</Text>
      <View style={[styles.who, { marginTop: 12 }]}>
        <View style={[styles.avatar, { backgroundColor: avatar }]}>
          <Text style={[type.badge, { color: "#fff", fontSize: 11.5 }]}>{initials(review.name)}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.label, { color: c.ink }]} numberOfLines={1}>
            {review.name}
            {review.city ? <Text style={{ fontFamily: "Nunito_600SemiBold", color: c.muted }}>{` · ${review.city}`}</Text> : null}
          </Text>
        </View>
        <View style={[styles.verified, { backgroundColor: c.successSoft }]}>
          <BadgeCheck size={12} color={c.success} strokeWidth={2.4} />
          <Text style={[type.badge, { fontSize: 10, color: c.success }]}>Verified</Text>
        </View>
      </View>
      {product?.slug ? (
        <Tap onPress={() => router.push(`/product/${product.slug}`)} style={[styles.product, { backgroundColor: c.sunken }]}>
          <View style={[styles.thumb, { backgroundColor: c.surface }]}>
            {product.image ? <Image source={{ uri: assetUrl(product.image) }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : null}
          </View>
          <Text style={[type.label, { color: c.ink, flex: 1 }]} numberOfLines={2}>
            {product.title}
          </Text>
        </Tap>
      ) : null}
    </View>
  );
}

/** Big average + star bars. `breakdown` is [{ stars, count }] for 5..1. */
export function RatingSummary({ average = 0, count = 0, breakdown = [] }) {
  const { c } = useTheme();
  return (
    <View style={styles.summary}>
      <View style={{ alignItems: "center", minWidth: 92 }}>
        <Text style={[type.screenTitle, { fontSize: 40, lineHeight: 46, color: c.ink }]}>{count ? Number(average).toFixed(1) : "–"}</Text>
        <Stars value={average} size={14} />
        <Text style={[type.caption, { color: c.muted, marginTop: 4 }]}>
          {count} review{count === 1 ? "" : "s"}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        {[5, 4, 3, 2, 1].map((stars) => {
          const row = breakdown.find((item) => item.stars === stars);
          const n = row?.count || 0;
          const pct = count ? Math.round((n / count) * 100) : 0;
          return (
            <View key={stars} style={styles.bar}>
              <Text style={[type.caption, { color: c.muted, width: 10 }]}>{stars}</Text>
              <Star size={11} color={c.sunDeep} fill={c.sun} />
              <View style={[styles.track, { backgroundColor: c.sunken }]}>
                <View style={{ width: `${pct}%`, height: "100%", backgroundColor: c.sun, borderRadius: 4 }} />
              </View>
              <Text style={[type.caption, { color: c.muted, width: 28, textAlign: "right" }]}>{n}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function breakdownFrom(reviews) {
  return [5, 4, 3, 2, 1].map((stars) => ({ stars, count: reviews.filter((r) => Math.round(Number(r.rating) || 0) === stars).length }));
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  who: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  verified: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, height: 22, borderRadius: 11 },
  product: { flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderRadius: 14, marginTop: 12 },
  thumb: { width: 40, height: 40, borderRadius: 10, overflow: "hidden" },
  summary: { flexDirection: "row", alignItems: "center", gap: 18 },
  bar: { flexDirection: "row", alignItems: "center", gap: 6 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
});
