import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { iconFor } from "../icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { SUPPORT_WHATSAPP_URL } from "../../content/contact";
import { StackHeader } from "../StackHeader";
import { Logo, Tap } from "../ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const ArrowRight = iconFor("arrowRight", "bold");
const MessageCircle = iconFor("whatsapp");

/** Text from the website's About page (frontend/src/app/about/page.js). */
const SHELVES = [
  ["🚗", "Cars, Bikes & Remote Toys", "remote cars, helicopters, ride-on cars, bicycles and more"],
  ["🏎️", "Diecast Collection", "detailed metal model cars and planes"],
  ["🔫", "Blasters & Battle Zone", "water guns, Nerf, gel blasters and action figures"],
  ["👶", "Little Baby World", "walkers, prams, feeding items and baby care"],
  ["🧠", "Learn & Create", "building blocks, science kits and smart learning toys"],
  ["🖍️", "Colours, Crafts & School Stuff", "art supplies, stationery and school bags"],
  ["🎲", "Games, Play & Outdoor Fun", "family games, puzzles, dolls, swings, slides and pools"],
  ["👗", "Kids Style & Dress-Up", "clothes, shoes and fun costumes"],
  ["🏠", "Home & Handy Gadgets", "home décor, clocks, mini fans and cool gadgets"],
];

const REASONS = [
  ["✅", "Quality first", "we check our products so you get what you see"],
  ["📝", "Honest descriptions", "clear details, real ages, and no false promises"],
  ["📦", "Careful packing", "your order arrives safe and ready to enjoy"],
  ["🚚", "Delivery all over Pakistan", "", "/pages/shipping"],
  ["💵", "Cash on delivery available", ""],
  ["🔄", "Exchange and return policy", "for damaged, faulty, wrong or missing items", "/pages/returns"],
  ["💬", "Friendly support", "real people ready to help you before and after you buy"],
];

function Section({ eyebrow, children }) {
  const { c } = useTheme();
  return (
    <View style={[styles.section, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Text style={[type.badge, { color: c.brand, letterSpacing: 1.4, marginBottom: 8 }]}>{eyebrow.toUpperCase()}</Text>
      {children}
    </View>
  );
}

export default function AboutScreen() {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const p = [type.body, { color: c.inkSoft, marginBottom: 10 }];

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StackHeader title="About us" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <LinearGradient
          colors={isDark ? ["#1d1a4a", "#141831"] : ["#fff4e0", "#efedff"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { borderColor: c.line }]}
        >
          <Logo height={48} />
          <Text style={[type.screenTitle, { color: c.ink, marginTop: 14 }]}>Many Moods, One Mall 💛</Text>
          <Text style={[type.body, { color: c.inkSoft, marginTop: 8 }]}>
            Welcome to Masti Mall, a Pakistani online store made for kids, families and happy homes.
          </Text>
          <Text style={[type.body, { color: c.inkSoft, marginTop: 8 }]}>
            Every child has many moods. Some days they want to race cars, some days they want to build, draw, dress up or just hug a teddy bear. Parents have many moods too, and many needs. That&apos;s why we brought everything together in one place: toys, baby essentials, kids&apos; fashion, school supplies and useful things for the home.
          </Text>
        </LinearGradient>

        <Section eyebrow="Our promise to you">
          <Text style={p}>
            We won&apos;t call ourselves Pakistan&apos;s No. 1 store. We let our customers decide that.{" "}
            <Text style={{ fontFamily: "Nunito_700Bold", color: c.brand }} onPress={() => router.push("/reviews")}>
              Read what they say
            </Text>
            .
          </Text>
          <Text style={p}>
            What we can tell you is this: parents and families across Pakistan trust Masti Mall because we keep our promises. We choose quality products, describe them honestly, pack them with care, and stand by every order.
          </Text>
          <Text style={[p, { marginBottom: 0 }]}>
            When you shop with us, you aren&apos;t just buying a product. You&apos;re buying a birthday surprise, an Eid gift, a child&apos;s first bicycle, or a moment your family will remember. We know how much that matters, so we treat every order like it&apos;s going to our own home.
          </Text>
        </Section>

        <Section eyebrow="What you'll find at Masti Mall">
          <View style={{ gap: 10 }}>
            {SHELVES.map(([emoji, name, text]) => (
              <View key={name} style={styles.row}>
                <View style={[styles.emoji, { backgroundColor: c.sunken }]}>
                  <Text style={{ fontSize: 18 }}>{emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[type.label, { fontSize: 14, color: c.ink }]}>{name}</Text>
                  <Text style={[type.caption, { color: c.muted }]}>{text}</Text>
                </View>
              </View>
            ))}
          </View>
        </Section>

        <Section eyebrow="Why families choose us">
          <View style={{ gap: 10 }}>
            {REASONS.map(([emoji, name, text, href]) => (
              <Tap key={name} disabled={!href} haptic={false} onPress={() => href && router.push(href)} style={styles.row}>
                <Text style={{ fontSize: 17 }}>{emoji}</Text>
                <Text style={[type.body, { color: c.inkSoft, flex: 1 }]}>
                  <Text style={{ fontFamily: "Nunito_700Bold", color: href ? c.brand : c.ink }}>{name}</Text>
                  {text ? ` – ${text}` : ""}
                </Text>
              </Tap>
            ))}
          </View>
        </Section>

        <Section eyebrow="From our family to yours">
          <Text style={p}>
            Behind Masti Mall is a small Pakistani team who believe that childhood should be full of fun, learning and laughter, and that parents deserve a store they can count on.
          </Text>
          <Text style={[p, { marginBottom: 0 }]}>
            Whenever you visit Masti Mall, we want you to feel at ease. You can trust what you see, rely on what you order, and know that if anything goes wrong, we&apos;ll make it right.
          </Text>
        </Section>

        <Section eyebrow="Our vision">
          <Text style={p}>
            To become Pakistan&apos;s most trusted family store, where every parent can shop with confidence and every child finds something to love.
          </Text>
          <Text style={p}>Thank you for being part of the Masti Mall family.</Text>
          <View style={{ gap: 10, marginTop: 4 }}>
            <Tap onPress={() => router.push("/")} haptic="medium" style={[styles.btn, { backgroundColor: c.brand }]}>
              <Text style={[type.button, { color: c.onBrand }]}>Start shopping</Text>
              <ArrowRight size={17} color={c.onBrand} />
            </Tap>
            <Tap onPress={() => Linking.openURL(SUPPORT_WHATSAPP_URL)} style={[styles.btn, { backgroundColor: isDark ? "#0e2e25" : "#e3f7ea" }]}>
              <MessageCircle size={17} color="#16a34a" />
              <Text style={[type.button, { color: isDark ? "#6ee7b7" : "#15803d" }]}>Ask us on WhatsApp</Text>
            </Tap>
          </View>
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 4, gap: 12, width: "100%", maxWidth: 760, alignSelf: "center" },
  hero: { borderRadius: 26, borderWidth: 1, padding: 20 },
  section: { borderRadius: 22, borderWidth: 1, padding: 18 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  emoji: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  btn: { height: 50, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
