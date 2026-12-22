import { Linking, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { api } from "../../lib/api";
import { formatPkr } from "../../lib/format";
import { useCheckoutSettings } from "../../lib/storeQueries";
import { SUPPORT_WHATSAPP_URL } from "../../content/contact";
import { GameArt } from "../games/GameArt";
import { Coin, Floaty } from "../games/Coin";
import { Stars } from "../reviews/ReviewBits";
import { Logo, Tap } from "../ui";
import { I, Icon as PIcon, iconFor } from "../icons";
import { PayLogo } from "../PayLogo";

// Phosphor icons (see components/icons.js), lucide-style props.
const ArrowRight = iconFor("arrowRight", "bold");
const BadgeCheck = iconFor("verified", "fill");
const ChevronRight = iconFor("caretRight", "bold");
const MessageCircle = iconFor("whatsapp");
const Play = iconFor("play", "fill");
const ShieldCheck = iconFor("shield");
const ShoppingBasket = iconFor("basket");
const Truck = iconFor("truck");
const Wallet = iconFor("wallet");

function SectionTitle({ title, action, onAction }) {
  const { c } = useTheme();
  return (
    <View style={styles.head}>
      <Text style={[type.sectionTitle, { color: c.ink, flex: 1 }]}>{title}</Text>
      {action ? (
        <Tap onPress={onAction} haptic={false} style={styles.headAction}>
          <Text style={[type.label, { color: c.brand }]}>{action}</Text>
          <ChevronRight size={15} color={c.brand} strokeWidth={2.4} />
        </Tap>
      ) : null}
    </View>
  );
}

/** Play & Earn banner (website games): tap to open the arcade. */
export function PlayPromo() {
  return (
    <Tap scaleTo={0.985} onPress={() => router.push("/play")} haptic="medium" style={{ marginHorizontal: 20 }}>
      <LinearGradient colors={["#6d28d9", "#312e81", "#1e1b4b"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.play}>
        <View style={[styles.glow, { top: -50, right: 40 }]} />
        <Floaty style={{ position: "absolute", right: 98, top: 12 }} delay={300}>
          <Coin size={22} />
        </Floaty>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.badge, { color: "#fde68a", letterSpacing: 1.4 }]}>MASTI ARCADE</Text>
          <Text style={[type.sectionTitle, { fontSize: 21, lineHeight: 26, color: "#fff" }]}>
            Play & <Text style={{ color: "#fcd34d" }}>Earn</Text>
          </Text>
          <Text style={[type.caption, { fontSize: 12.5, lineHeight: 17, color: "rgba(255,255,255,0.8)" }]}>Clear a stage, win store credit for real toys.</Text>
          <View style={styles.playBtn}>
            <Play size={13} color="#312e81" fill="#312e81" />
            <Text style={[type.buttonSm, { color: "#312e81" }]}>Play free</Text>
          </View>
        </View>
        <View style={{ width: 96, height: 96 }}>
          <Floaty distance={5} duration={1400} style={{ position: "absolute", left: 0, top: 6 }}>
            <GameArt slug="tank" size={62} />
          </Floaty>
          <Floaty distance={6} duration={1700} delay={400} style={{ position: "absolute", right: 0, bottom: 0 }}>
            <GameArt slug="plane" size={56} />
          </Floaty>
        </View>
      </LinearGradient>
    </Tap>
  );
}

/** Newest customer reviews in a swipe row (website ReviewStrip). */
export function ReviewStrip() {
  const { c, shadow } = useTheme();
  const { width } = useWindowDimensions();
  const result = useQuery({ queryKey: ["store-reviews-strip"], queryFn: () => api("/reviews?limit=8"), staleTime: 5 * 60 * 1000 });
  const items = (result.data?.items || []).filter((item) => item.text);
  const summary = result.data?.summary;
  if (!items.length) return null;
  const cardWidth = Math.min(300, width * 0.78);
  return (
    <View>
      <SectionTitle title="What parents say" action="All reviews" onAction={() => router.push("/reviews")} />
      {summary?.count ? (
        <View style={styles.rating}>
          <Stars value={summary.average} size={14} />
          <Text style={[type.caption, { color: c.muted }]}>
            {summary.average.toFixed(1)} from {summary.count} review{summary.count === 1 ? "" : "s"}
          </Text>
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth + 12} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
        {items.map((review) => (
          <Tap
            key={review.id}
            scaleTo={0.98}
            haptic={false}
            onPress={() => (review.product?.slug ? router.push(`/product/${review.product.slug}`) : router.push("/reviews"))}
            style={[styles.review, { width: cardWidth, backgroundColor: c.surface, borderColor: c.line }, shadow(1)]}
          >
            <Stars value={review.rating} size={13} />
            <Text style={[type.body, { fontSize: 13.5, lineHeight: 19, color: c.inkSoft, marginTop: 8, flex: 1 }]} numberOfLines={4}>
              “{review.text}”
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 }}>
              <Text style={[type.label, { color: c.ink, flexShrink: 1 }]} numberOfLines={1}>
                {review.name}
                {review.city ? <Text style={{ fontFamily: "Nunito_600SemiBold", color: c.muted }}>{` · ${review.city}`}</Text> : null}
              </Text>
              <BadgeCheck size={13} color={c.success} />
            </View>
            {review.product?.title ? (
              <Text style={[type.caption, { color: c.brand, marginTop: 2 }]} numberOfLines={1}>
                {review.product.title}
              </Text>
            ) : null}
          </Tap>
        ))}
      </ScrollView>
    </View>
  );
}

/** "Many Moods, One Mall" band (website OurStory). */
export function OurStory() {
  const { c, isDark } = useTheme();
  return (
    <LinearGradient colors={isDark ? ["#1d1a4a", "#141831"] : ["#fff4e0", "#efedff"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.story, { borderColor: c.line }]}>
      <Text style={[type.badge, { color: c.brand, letterSpacing: 1.4 }]}>OUR STORY</Text>
      <Text style={[type.sectionTitle, { fontSize: 21, lineHeight: 26, color: c.ink, marginTop: 4 }]}>Many Moods, One Mall 💛</Text>
      <Text style={[type.body, { fontSize: 13.5, lineHeight: 20, color: c.inkSoft, marginTop: 6 }]}>
        Welcome to Masti Mall, a Pakistani online store made for kids, families and happy homes. Every child has many moods — some days they race cars, some days they build, draw, dress up or hug a teddy bear. That&apos;s why we brought everything together in one place.
      </Text>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        <Tap onPress={() => router.push("/pages/about")} style={[styles.storyBtn, { backgroundColor: c.ink }]}>
          <Text style={[type.buttonSm, { color: c.canvas }]}>Read our story</Text>
          <ArrowRight size={15} color={c.canvas} />
        </Tap>
        <Tap onPress={() => Linking.openURL(SUPPORT_WHATSAPP_URL)} style={[styles.storyBtn, { backgroundColor: isDark ? "#0e2e25" : "#e3f7ea" }]}>
          <MessageCircle size={15} color="#16a34a" />
          <Text style={[type.buttonSm, { color: isDark ? "#6ee7b7" : "#15803d" }]}>WhatsApp us</Text>
        </Tap>
      </View>
    </LinearGradient>
  );
}

/** "Why Masti Mall" points, with the admin's live delivery fees (website TrustStrip). */
export function TrustStrip({ withMix = true }) {
  const { c } = useTheme();
  const delivery = useCheckoutSettings();
  const points = [
    { Icon: Wallet, title: "Flexible payment", text: "COD, JazzCash, or EasyPaisa. Wallet orders need a receipt at checkout." },
    { Icon: ShieldCheck, title: "Prices checked again", text: "Totals are calculated on our server from live price and stock." },
    {
      Icon: Truck,
      title: `Free delivery from ${formatPkr(delivery.freeShippingAt)}`,
      text: `Under that, delivery is ${formatPkr(delivery.nearFee)} in big cities and ${formatPkr(delivery.farFee)} elsewhere.`,
    },
    ...(withMix ? [{ Icon: ShoppingBasket, title: "Toys + décor, one checkout", text: "Fill a cart with play and home pieces — one order, one track link." }] : []),
  ];
  return (
    <View>
      <SectionTitle title="Why Masti Mall" />
      <View style={styles.trustGrid}>
        {points.map(({ Icon, title, text }) => (
          <View key={title} style={[styles.trust, { backgroundColor: c.surface, borderColor: c.line }]}>
            <View style={[styles.trustIcon, { backgroundColor: c.brandSoft }]}>
              <Icon size={18} color={c.brand} strokeWidth={2.1} />
            </View>
            <Text style={[type.label, { fontSize: 13.5, color: c.ink, marginTop: 8 }]}>{title}</Text>
            <Text style={[type.caption, { color: c.muted, marginTop: 2 }]}>{text}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const FOOTER_LINKS = [
  { label: "Track order", href: "/track", Icon: I.package, tone: "#4f46e5" },
  { label: "Reviews", href: "/reviews", Icon: I.star, tone: "#f59e0b" },
  { label: "Play & Earn", href: "/play", Icon: I.game, tone: "#9333ea" },
  { label: "Shipping", href: "/pages/shipping", Icon: I.truck, tone: "#0f766e" },
  { label: "Returns", href: "/pages/returns", Icon: I.returns, tone: "#e11d48" },
  { label: "About us", href: "/pages/about", Icon: I.info, tone: "#0284c7" },
  { label: "Help", href: "/help", Icon: I.help, tone: "#16a34a" },
  { label: "Terms", href: "/pages/terms", Icon: I.file, tone: "#64748b" },
  { label: "Privacy", href: "/pages/privacy", Icon: I.lock, tone: "#475569" },
];

const PAYMENTS = [
  { id: "cod", label: "Cash on delivery" },
  { id: "jazzcash", label: "JazzCash" },
  { id: "easypaisa", label: "EasyPaisa" },
];

/** Lighter version of each link colour for dark mode. */
const DARK_TONE = {"#4f46e5":"#a5b4fc","#f59e0b":"#fcd34d","#9333ea":"#d8b4fe","#0f766e":"#5eead4","#e11d48":"#fda4af","#0284c7":"#7dd3fc","#16a34a":"#86efac","#64748b":"#cbd5e1","#475569":"#cbd5e1"};

/** Footer like a pro store app: a help card, an icon grid of links, and a brand sign-off. */
export function StoreFooterLinks() {
  const { c, isDark } = useTheme();
  return (
    <View style={styles.footer}>
      {/* Help card */}
      <LinearGradient colors={isDark ? ["#1e1b4b", "#312e81"] : ["#312e81", "#4f46e5"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.help}>
        <View style={styles.helpGlow} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.badge, { color: "#fbbf24" }]}>NEED A HAND?</Text>
          <Text style={[type.sectionTitle, { color: "#fff", fontSize: 16, lineHeight: 20 }]}>We reply on WhatsApp</Text>
        </View>
        <Tap onPress={() => Linking.openURL(SUPPORT_WHATSAPP_URL)} style={styles.helpBtn} accessibilityLabel="Chat on WhatsApp">
          <PIcon name="whatsapp" size={18} color="#fff" weight="fill" />
          <Text style={[type.buttonSm, { color: "#fff" }]}>Chat</Text>
        </Tap>
      </LinearGradient>

      {/* Link grid */}
      <View style={[styles.grid, { backgroundColor: c.surface, borderColor: c.line }]}>
        {FOOTER_LINKS.map(({ label, href, Icon, tone }) => (
          <Tap key={href} haptic={false} onPress={() => router.push(href)} style={styles.cell} accessibilityRole="link">
            <View style={[styles.cellIcon, { backgroundColor: isDark ? `${DARK_TONE[tone]}1f` : `${tone}14` }]}>
              <PIcon as={Icon} size={16} color={isDark ? DARK_TONE[tone] : tone} />
            </View>
            <Text numberOfLines={1} style={[type.label, { flexShrink: 1, color: c.inkSoft, fontSize: 12 }]}>{label}</Text>
          </Tap>
        ))}
      </View>

      {/* Sign-off */}
      <View style={styles.signoff}>
        <Logo height={30} />
        <Text style={[type.caption, { color: c.muted, textAlign: "center" }]}>Toys and decor delivered all over Pakistan</Text>
        <View style={styles.pays}>
          {PAYMENTS.map(({ id, label }) => (
            <View key={label} style={[styles.pay, { borderColor: c.line, backgroundColor: c.surface }]}>
              <PayLogo id={id} height={18} />
              <Text style={[type.caption, { color: c.inkSoft }]}>{label}</Text>
            </View>
          ))}
        </View>
        <Text style={[type.caption, { color: c.muted, fontSize: 11 }]}>© {new Date().getFullYear()} Masti Mall · Many Moods, One Mall</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, marginBottom: 12, gap: 12 },
  headAction: { flexDirection: "row", alignItems: "center", gap: 1, paddingVertical: 4, paddingLeft: 8 },
  play: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 24, padding: 18, overflow: "hidden" },
  glow: { position: "absolute", width: 160, height: 160, borderRadius: 80, backgroundColor: "rgba(167,139,250,0.18)" },
  playBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 10, height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: "#fde68a" },
  rating: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, marginTop: -6, marginBottom: 12 },
  review: { borderRadius: 20, borderWidth: 1, padding: 16, minHeight: 168 },
  story: { marginHorizontal: 20, borderRadius: 24, borderWidth: 1, padding: 20 },
  storyBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 40, paddingHorizontal: 16, borderRadius: 20 },
  trustGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 20 },
  trust: { flexGrow: 1, flexBasis: "45%", borderRadius: 18, borderWidth: 1, padding: 14 },
  trustIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  footer: { paddingHorizontal: 16, gap: 10 },
  help: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18, paddingVertical: 12, paddingLeft: 16, paddingRight: 12, overflow: "hidden" },
  helpGlow: { position: "absolute", right: -40, top: -50, width: 150, height: 150, borderRadius: 75, backgroundColor: "rgba(251,191,36,0.16)" },
  helpBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: "#16a34a" },
  grid: { flexDirection: "row", flexWrap: "wrap", borderRadius: 18, borderWidth: 1, paddingVertical: 6, paddingHorizontal: 6 },
  cell: { width: "33.33%", flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 7, paddingHorizontal: 6 },
  cellIcon: { width: 26, height: 26, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  signoff: { alignItems: "center", gap: 6, paddingTop: 4 },
  pays: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  pay: { flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 5, paddingRight: 10, height: 28, borderRadius: 14, borderWidth: 1 },
});
