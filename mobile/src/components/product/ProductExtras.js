import { useState } from "react";
import { Linking, Platform, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { iconFor } from "../icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { SITE_URL, api, assetUrl } from "../../lib/api";
import { formatPkr } from "../../lib/format";
import { useCheckoutSettings } from "../../lib/storeQueries";
import { ReviewCard, RatingSummary, breakdownFrom } from "../reviews/ReviewBits";
import { Tap, tapFeedback } from "../ui";
import { ProductVideo } from "./ProductVideo";

// Phosphor icons (see components/icons.js), lucide-style props.
const BellRing = iconFor("bell");
const ChevronRight = iconFor("caretRight", "bold");
const Clock = iconFor("clock");
const MessageCircleHeart = iconFor("whatsapp", "fill");
const PenLine = iconFor("pencil", "bold");
const Share2 = iconFor("share");
const Truck = iconFor("truck");
const Wallet = iconFor("wallet");

/** Website link for a product (same shape as the website's productPath). */
export function productUrl(product) {
  const department = product?.department?.slug || "shop";
  const category = product?.pathCategory?.slug || product?.categoryParent?.slug || product?.category?.slug || "item";
  return `${SITE_URL}/${department}/${category}/${product.slug}`;
}

/** The website's warm kid-to-parent WhatsApp note (frontend/src/lib/share.js). */
function askParentMessage(product) {
  return [
    "Hi Mom / Dad 💛",
    "",
    "I saw a toy I really love on Masti Mall…",
    "Can we please look at it together?",
    "",
    `✨ ${product?.title || "this toy"}`,
    productUrl(product),
    "",
    "Pretty please? 🙏🧸",
  ].join("\n");
}

function normalizePhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("92")) digits = `0${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith("3")) digits = `0${digits}`;
  return digits;
}

const isPkMobile = (value) => /^03\d{9}$/.test(normalizePhone(value));

/**
 * Product page extras from the website's buy box: videos, "Send to Mom or Dad", share,
 * "tell me when it's back" for sold-out items, and delivery fees/times from the admin's settings.
 */
export function ProductActions({ product }) {
  const { c, isDark } = useTheme();
  const delivery = useCheckoutSettings();
  const videos = (product.videos || []).map((item) => assetUrl(item?.url)).filter(Boolean);
  const [video, setVideo] = useState(0);

  async function share() {
    tapFeedback();
    const url = productUrl(product);
    try {
      await Share.share(Platform.OS === "ios" ? { url, message: product.title } : { message: `${product.title}\n${url}`, title: product.title });
    } catch {
      // Closed.
    }
  }

  function askParent() {
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(askParentMessage(product))}`).catch(() => share());
  }

  return (
    <View style={{ marginTop: 18, gap: 12 }}>
      {videos.length ? (
        <View style={{ gap: 8 }}>
          <ProductVideo key={videos[video]} url={videos[video]} poster={assetUrl(product.images?.[0]?.url)} style={[styles.video, { borderColor: c.line }]} />
          {videos.length > 1 ? (
            <View style={{ flexDirection: "row", gap: 6 }}>
              {videos.map((url, i) => (
                <Tap key={url} onPress={() => setVideo(i)} style={[styles.videoTab, { backgroundColor: i === video ? c.ink : c.sunken }]}>
                  <Text style={[type.label, { color: i === video ? c.canvas : c.ink }]}>Video {i + 1}</Text>
                </Tap>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Tap onPress={askParent} style={[styles.parent, { flex: 1, backgroundColor: isDark ? "#0e2e25" : "#ecfdf5", borderColor: isDark ? "#14532d" : "#a7f3d0" }]}>
          <View style={styles.wa}>
            <MessageCircleHeart size={16} color="#fff" strokeWidth={2.3} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.label, { fontSize: 14, color: c.ink }]} numberOfLines={1}>
              Send to Mom or Dad
            </Text>
            <Text style={[type.caption, { color: c.muted }]} numberOfLines={1}>
              Share on WhatsApp 💛
            </Text>
          </View>
        </Tap>
        <Tap onPress={share} accessibilityLabel="Share" style={[styles.share, { backgroundColor: c.sunken }]}>
          <Share2 size={19} color={c.ink} strokeWidth={2.2} />
        </Tap>
      </View>

      {!product.inStock ? <NotifyForm productId={product.id} /> : null}

      <View style={[styles.delivery, { backgroundColor: c.surfaceAlt, borderColor: c.line }]}>
        <Row Icon={Truck} color={c.brand}>
          <Text style={[type.label, { fontSize: 13.5, color: c.ink }]}>Free delivery from {formatPkr(delivery.freeShippingAt)}</Text>
          <Text style={[type.caption, { color: c.muted }]}>
            {formatPkr(delivery.nearFee)} in {delivery.nearCitiesLabel}. {formatPkr(delivery.farFee)} in other cities.
          </Text>
        </Row>
        <Row Icon={Clock} color={c.sunDeep}>
          <Text style={[type.label, { fontSize: 13.5, color: c.ink }]}>Arrives in 1–6 working days</Text>
          <Text style={[type.caption, { color: c.muted }]}>Lahore 1–2 · Punjab 2–3 · outside Punjab 4–6</Text>
        </Row>
        <Row Icon={Wallet} color={c.success}>
          <Text style={[type.label, { fontSize: 13.5, color: c.ink }]}>COD, JazzCash & EasyPaisa</Text>
          <Text style={[type.caption, { color: c.muted }]}>Damaged or wrong item? Report within 24 hours.</Text>
        </Row>
        <Tap haptic={false} onPress={() => router.push("/pages/shipping")} style={styles.more}>
          <Text style={[type.label, { color: c.brand }]}>Delivery & returns</Text>
          <ChevronRight size={14} color={c.brand} strokeWidth={2.4} />
        </Tap>
      </View>
    </View>
  );
}

function Row({ Icon, color, children }) {
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
      <Icon size={18} color={color} strokeWidth={2.1} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 1 }}>{children}</View>
    </View>
  );
}

function NotifyForm({ productId }) {
  const { c } = useTheme();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    if (!isPkMobile(phone)) return setError("Phone number should look like 03XX-XXXXXXX.");
    setBusy(true);
    try {
      await api("/notify", { method: "POST", body: JSON.stringify({ productId, phone: normalizePhone(phone) }) });
      tapFeedback("success");
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.notify, { backgroundColor: c.brandSoft }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <BellRing size={17} color={c.brand} strokeWidth={2.3} />
        <Text style={[type.label, { fontSize: 14, color: c.ink }]}>{done ? "We'll message this number when it's back." : "Sold out right now"}</Text>
      </View>
      {!done ? (
        <>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="03XX-XXXXXXX"
              placeholderTextColor={c.muted}
              maxLength={16}
              style={[type.label, styles.input, { backgroundColor: c.surface, color: c.ink, borderColor: c.line }]}
            />
            <Tap onPress={submit} disabled={busy} style={[styles.notifyBtn, { backgroundColor: c.brand }]}>
              <Text style={[type.buttonSm, { color: c.onBrand }]}>{busy ? "…" : "Notify me"}</Text>
            </Tap>
          </View>
          {error ? <Text style={[type.caption, { color: c.sale }]}>{error}</Text> : null}
        </>
      ) : null}
    </View>
  );
}

/** Reviews on the product page: summary, newest three, write + see all. Other products' reviews when it has none (like the website). */
export function ProductReviews({ product, reviews = [], otherReviews = [] }) {
  const { c, shadow } = useTheme();
  const count = Math.max(product.ratingCount || 0, reviews.length);
  const average = product.ratingAvg || (reviews.length ? reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviews.length : 0);
  const write = () => router.push(`/reviews/write?slug=${encodeURIComponent(product.slug)}`);

  return (
    <View style={styles.reviews}>
      <View style={styles.reviewsHead}>
        <Text style={[type.sectionTitle, { color: c.ink, flex: 1 }]}>Reviews</Text>
        <Tap onPress={write} style={[styles.writeBtn, { backgroundColor: c.sun }]}>
          <PenLine size={14} color="#17171c" strokeWidth={2.4} />
          <Text style={[type.buttonSm, { color: "#17171c" }]}>Write a review</Text>
        </Tap>
      </View>

      {reviews.length ? (
        <>
          <View style={[styles.summary, { backgroundColor: c.surface, borderColor: c.line }, shadow(1)]}>
            <RatingSummary average={average} count={count} breakdown={breakdownFrom(reviews)} />
          </View>
          {reviews.slice(0, 3).map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
          {reviews.length > 3 ? (
            <Tap onPress={() => router.push(`/reviews?slug=${encodeURIComponent(product.slug)}&title=${encodeURIComponent(product.title)}`)} style={[styles.all, { borderColor: c.line }]}>
              <Text style={[type.button, { color: c.ink }]}>See all {reviews.length} reviews</Text>
              <ChevronRight size={16} color={c.ink} />
            </Tap>
          ) : null}
        </>
      ) : (
        <>
          <View style={[styles.summary, { backgroundColor: c.surface, borderColor: c.line, alignItems: "center", gap: 4 }]}>
            <Text style={{ fontSize: 30 }}>⭐</Text>
            <Text style={[type.label, { fontSize: 14, color: c.ink }]}>No reviews yet</Text>
            <Text style={[type.caption, { color: c.muted, textAlign: "center" }]}>Be the first to share how your little one liked this item.</Text>
          </View>
          {otherReviews.length ? (
            <>
              <Text style={[type.label, { color: c.muted, marginTop: 4 }]}>What parents say about other toys</Text>
              {otherReviews.map((review) => (
                <ReviewCard key={review.id} review={review} showProduct />
              ))}
            </>
          ) : null}
          <Tap onPress={() => router.push("/reviews")} haptic={false} style={styles.more}>
            <Text style={[type.label, { color: c.brand }]}>All store reviews</Text>
            <ChevronRight size={14} color={c.brand} strokeWidth={2.4} />
          </Tap>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  video: { width: "100%", aspectRatio: 16 / 10, borderRadius: 18, borderWidth: 1 },
  videoTab: { paddingHorizontal: 12, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  parent: { flexDirection: "row", alignItems: "center", gap: 10, height: 56, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1 },
  wa: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#25D366", alignItems: "center", justifyContent: "center" },
  share: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  delivery: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 12 },
  more: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start" },
  notify: { borderRadius: 18, padding: 14, gap: 10 },
  input: { flex: 1, height: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 15, outlineStyle: "none" },
  notifyBtn: { height: 46, paddingHorizontal: 16, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  reviews: { paddingHorizontal: 20, paddingTop: 24, gap: 12 },
  reviewsHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  writeBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18 },
  summary: { borderRadius: 22, borderWidth: 1, padding: 16 },
  all: { height: 48, borderRadius: 16, borderWidth: 1.5, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
});
