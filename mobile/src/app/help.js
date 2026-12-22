import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { iconFor } from "../components/icons";
import { useTheme } from "../theme/ThemeProvider";
import { type } from "../theme/tokens";
import { api } from "../lib/api";
import { formatPkr } from "../lib/format";
import { useCheckoutSettings } from "../lib/storeQueries";
import { SOCIAL_LINKS, SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_DISPLAY, WHATSAPP_HELP_URL } from "../content/contact";
import { Stars } from "../components/reviews/ReviewBits";
import { StackHeader } from "../components/StackHeader";
import { Tap } from "../components/ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const ChevronRight = iconFor("caretRight", "bold");
const FileText = iconFor("file");
const Gamepad2 = iconFor("game");
const Heart = iconFor("heart");
const Info = iconFor("info");
const Mail = iconFor("mail");
const MessageCircle = iconFor("whatsapp");
const MessagesSquare = iconFor("chats");
const Package = iconFor("package");
const Phone = iconFor("phoneCall");
const RotateCcw = iconFor("returns");
const ShieldCheck = iconFor("shield");
const Star = iconFor("star", "regular");
const Truck = iconFor("truck");
const Wallet = iconFor("wallet");

/** Help centre: the website's help panel (guide, live chat, WhatsApp) plus the footer's links. */
export default function HelpScreen() {
  const { c, isDark, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const delivery = useCheckoutSettings();
  const reviews = useQuery({ queryKey: ["store-reviews-latest"], queryFn: () => api("/reviews?limit=1"), staleTime: 5 * 60 * 1000 });
  const summary = reviews.data?.summary;
  const latest = reviews.data?.items?.[0];

  const guides = [
    { Icon: Package, title: "Track an order", text: "Have your order number and the phone used at checkout.", href: "/track", tone: isDark ? ["#262259", "#b9b0ff"] : ["#e0e7ff", "#4338ca"] },
    {
      Icon: Truck,
      title: "Delivery & shipping",
      text: `Free delivery from ${formatPkr(delivery.freeShippingAt)}. Otherwise ${formatPkr(delivery.nearFee)} in big cities, ${formatPkr(delivery.farFee)} elsewhere.`,
      href: "/pages/shipping",
      tone: isDark ? ["#0e2b36", "#5eead4"] : ["#ccfbf1", "#0f766e"],
    },
    { Icon: Wallet, title: "Payments", text: "COD, JazzCash, or EasyPaisa — wallet orders need a receipt.", href: "/(tabs)/cart", tone: isDark ? ["#3a2e10", "#fcd34d"] : ["#fef3c7", "#b45309"] },
    { Icon: RotateCcw, title: "Returns & exchanges", text: "Damaged, faulty, wrong or missing item? Tell us within 24 hours.", href: "/pages/returns", tone: isDark ? ["#3b1631", "#ff8fa0"] : ["#ffe4e6", "#be123c"] },
  ];

  const links = [
    { Icon: Gamepad2, label: "Play & Earn", href: "/play" },
    { Icon: Star, label: "Customer reviews", href: "/reviews" },
    { Icon: Heart, label: "Wishlist", href: "/wishlist" },
    { Icon: Info, label: "About Masti Mall", href: "/pages/about" },
    { Icon: Truck, label: "Shipping & Delivery", href: "/pages/shipping" },
    { Icon: RotateCcw, label: "Returns & Refunds", href: "/pages/returns" },
    { Icon: FileText, label: "Terms of Service", href: "/pages/terms" },
    { Icon: ShieldCheck, label: "Privacy Policy", href: "/pages/privacy" },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StackHeader title="Help & support" subtitle="We usually reply within minutes" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        {/* Contact */}
        <View style={styles.contactGrid}>
          <Tap onPress={() => router.push("/support")} haptic="medium" style={[styles.contact, { backgroundColor: isDark ? "#4f46e5" : "#5b4cf0" }]}>
            <MessagesSquare size={22} color="#fff" />
            <Text style={[type.label, { fontSize: 14, color: "#fff" }]}>Live chat</Text>
            <Text style={[type.caption, { color: "rgba(255,255,255,0.8)" }]}>Chat with our team</Text>
          </Tap>
          <Tap onPress={() => Linking.openURL(WHATSAPP_HELP_URL)} haptic="medium" style={[styles.contact, { backgroundColor: "#16a34a" }]}>
            <MessageCircle size={22} color="#fff" />
            <Text style={[type.label, { fontSize: 14, color: "#fff" }]}>WhatsApp</Text>
            <Text style={[type.caption, { color: "rgba(255,255,255,0.85)" }]}>{SUPPORT_PHONE_DISPLAY}</Text>
          </Tap>
        </View>
        <View style={styles.contactGrid}>
          <Tap onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)} style={[styles.pill, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Phone size={17} color={c.ink} />
            <Text style={[type.label, { color: c.ink }]}>Call us</Text>
          </Tap>
          <Tap onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} style={[styles.pill, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Mail size={17} color={c.ink} />
            <Text style={[type.label, { color: c.ink }]}>Email</Text>
          </Tap>
        </View>

        {/* Guide */}
        <Text style={[type.sectionTitle, styles.h2, { color: c.ink }]}>Guide me</Text>
        <View style={{ gap: 10 }}>
          {guides.map(({ Icon, title, text, href, tone: [bg, fg] }) => (
            <Tap key={title} onPress={() => router.push(href)} scaleTo={0.98} style={[styles.guide, { backgroundColor: c.surface, borderColor: c.line }, shadow(1)]}>
              <View style={[styles.guideIcon, { backgroundColor: bg }]}>
                <Icon size={20} color={fg} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[type.cardTitle, { fontSize: 14.5, color: c.ink }]}>{title}</Text>
                <Text style={[type.caption, { color: c.muted, marginTop: 1 }]}>{text}</Text>
              </View>
              <ChevronRight size={17} color={c.muted} />
            </Tap>
          ))}
        </View>

        {/* What parents say */}
        <Tap onPress={() => router.push("/reviews")} scaleTo={0.98} style={[styles.reviews, { backgroundColor: isDark ? "#1f1a0e" : "#fffbeb", borderColor: isDark ? "#4a3b12" : "#fde68a" }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Text style={[type.screenTitle, { fontSize: 34, lineHeight: 40, color: c.ink }]}>{summary?.count ? summary.average.toFixed(1) : "5.0"}</Text>
            <View style={{ flex: 1 }}>
              <Stars value={summary?.count ? summary.average : 5} size={15} />
              <Text style={[type.caption, { color: c.muted, marginTop: 3 }]}>
                {summary?.count ? `From ${summary.count} happy ${summary.count === 1 ? "customer" : "customers"}` : "Real reviews from our customers"}
              </Text>
            </View>
            <View style={styles.allReviews}>
              <Text style={[type.label, { color: c.brand }]}>All reviews</Text>
              <ChevronRight size={14} color={c.brand} />
            </View>
          </View>
          {latest?.text ? (
            <Text style={[type.body, { fontSize: 13.5, color: c.inkSoft, marginTop: 10 }]} numberOfLines={3}>
              “{latest.text}” <Text style={{ fontFamily: "Nunito_700Bold", color: c.ink }}>— {latest.name}{latest.city ? `, ${latest.city}` : ""}</Text>
            </Text>
          ) : null}
        </Tap>

        {/* Links */}
        <Text style={[type.sectionTitle, styles.h2, { color: c.ink }]}>More from Masti Mall</Text>
        <View style={[styles.links, { backgroundColor: c.surface, borderColor: c.line }]}>
          {links.map(({ Icon, label, href }, i) => (
            <Tap key={href} onPress={() => router.push(href)} haptic={false} style={[styles.link, i > 0 ? { borderTopWidth: 1, borderColor: c.line } : null]}>
              <Icon size={18} color={c.brand} strokeWidth={2.1} />
              <Text style={[type.label, { fontSize: 14, color: c.ink, flex: 1 }]}>{label}</Text>
              <ChevronRight size={16} color={c.muted} />
            </Tap>
          ))}
        </View>

        <Text style={[type.label, { color: c.muted, marginTop: 18, marginBottom: 8 }]}>Follow us</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {SOCIAL_LINKS.map((item) => (
            <Tap key={item.id} onPress={() => Linking.openURL(item.href)} style={[styles.social, { backgroundColor: c.surface, borderColor: c.line }]}>
              <Text style={[type.label, { color: c.inkSoft }]}>{item.label}</Text>
            </Tap>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 4, width: "100%", maxWidth: 760, alignSelf: "center" },
  contactGrid: { flexDirection: "row", gap: 10, marginBottom: 10 },
  contact: { flex: 1, borderRadius: 22, padding: 16, gap: 4, minHeight: 112, justifyContent: "flex-end" },
  pill: { flex: 1, height: 48, borderRadius: 16, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  h2: { marginTop: 18, marginBottom: 10 },
  guide: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 20, borderWidth: 1 },
  guideIcon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  reviews: { marginTop: 16, borderRadius: 22, borderWidth: 1, padding: 16 },
  allReviews: { flexDirection: "row", alignItems: "center", gap: 2 },
  links: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 16 },
  link: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 },
  social: { paddingHorizontal: 14, height: 36, borderRadius: 18, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
