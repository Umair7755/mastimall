import { useRef, useState } from "react";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { POLICIES } from "../../content/policies";
import { STORE_ADDRESS, STORE_MAP_URL, SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from "../../content/contact";
import { StackHeader } from "../../components/StackHeader";
import { EmptyState, Tap } from "../../components/ui";
import AboutScreen from "../../components/pages/About";

// Phosphor icons (see components/icons.js), lucide-style props.
const CheckCircle2 = iconFor("checkCircle");
const ChevronRight = iconFor("caretRight", "bold");
const Info = iconFor("info");
const Mail = iconFor("mail");
const MapPin = iconFor("mapPin");
const MessageCircle = iconFor("whatsapp");

const ORDER = [
  { slug: "shipping", label: "Shipping & Delivery" },
  { slug: "returns", label: "Returns & Refunds" },
  { slug: "terms", label: "Terms of Service" },
  { slug: "privacy", label: "Privacy Policy" },
];

const ACCENTS = {
  ink: { light: "#17171c", dark: "#c9cce6" },
  rose: { light: "#e11d48", dark: "#ff6b7d" },
  teal: { light: "#0f766e", dark: "#2dd4bf" },
  brand: { light: "#5b4cf0", dark: "#9d90ff" },
};

/** Inline **bold** like the website's policy pages. */
function Rich({ text, style, boldColor }) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={style}>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <Text key={i} style={{ fontFamily: "Nunito_700Bold", color: boldColor }}>
            {part.slice(2, -2)}
          </Text>
        ) : (
          part
        )
      )}
    </Text>
  );
}

function Block({ block, accent }) {
  const { c } = useTheme();
  const body = [type.body, { color: c.inkSoft }];
  if (block.type === "p") return <Rich text={block.text} style={body} boldColor={c.ink} />;
  if (block.type === "note") {
    return (
      <View style={[styles.note, { backgroundColor: c.accentSoft, borderColor: c.scheme === "dark" ? "#4a3b12" : "#fde68a" }]}>
        <Info size={16} color={c.sunDeep} style={{ marginTop: 2 }} />
        <Rich text={block.text} style={[body, { flex: 1 }]} boldColor={c.ink} />
      </View>
    );
  }
  if (block.type === "ul") {
    return (
      <View style={{ gap: 8 }}>
        {block.items.map((item) => (
          <View key={item} style={{ flexDirection: "row", gap: 10 }}>
            <CheckCircle2 size={16} color={accent} style={{ marginTop: 3 }} />
            <Rich text={item} style={[body, { flex: 1 }]} boldColor={c.ink} />
          </View>
        ))}
      </View>
    );
  }
  if (block.type === "table") {
    return (
      <View style={[styles.table, { borderColor: c.line }]}>
        <View style={[styles.tr, { backgroundColor: c.sunken }]}>
          {block.headers.map((header) => (
            <Text key={header} style={[type.label, styles.td, { color: c.ink }]}>
              {header}
            </Text>
          ))}
        </View>
        {block.rows.map((row, r) => (
          <View key={r} style={[styles.tr, { borderTopWidth: 1, borderColor: c.line }]}>
            {row.map((cell, i) => (
              <Text key={i} style={[type.body, styles.td, { fontSize: 13, color: c.inkSoft }]}>
                {cell}
              </Text>
            ))}
          </View>
        ))}
      </View>
    );
  }
  if (block.type === "returnAddress") {
    return (
      <View style={[styles.card, { backgroundColor: c.sunken }]}>
        <Text style={[type.caption, { color: c.muted }]}>Return address</Text>
        <Text style={[type.label, { fontSize: 14, color: c.ink }]}>{STORE_ADDRESS}</Text>
        <Tap onPress={() => Linking.openURL(STORE_MAP_URL)} style={styles.link}>
          <MapPin size={15} color={c.brand} />
          <Text style={[type.label, { color: c.brand }]}>Open in Google Maps</Text>
        </Tap>
      </View>
    );
  }
  if (block.type === "contact") {
    return (
      <View style={[styles.card, { backgroundColor: c.sunken }]}>
        {block.email ? (
          <Tap onPress={() => Linking.openURL(`mailto:${block.email}`)} style={styles.link}>
            <Mail size={15} color={c.brand} />
            <Text style={[type.label, { color: c.brand }]}>{block.email}</Text>
          </Tap>
        ) : null}
        {block.whatsapp ? (
          <Tap onPress={() => Linking.openURL(`https://wa.me/${String(block.whatsapp).replace(/\D/g, "")}`)} style={styles.link}>
            <MessageCircle size={15} color="#16a34a" />
            <Text style={[type.label, { color: "#16a34a" }]}>{block.whatsapp}</Text>
          </Tap>
        ) : null}
        <Tap onPress={() => Linking.openURL(STORE_MAP_URL)} style={styles.link}>
          <MapPin size={15} color={c.muted} />
          <Text style={[type.caption, { color: c.muted, flex: 1 }]}>{STORE_ADDRESS}</Text>
        </Tap>
      </View>
    );
  }
  return null;
}

export default function PageScreen() {
  const { slug } = useLocalSearchParams();
  if (slug === "about") return <AboutScreen />;
  return <PolicyScreen slug={slug === "delivery-terms" ? "shipping" : slug} />;
}

function PolicyScreen({ slug }) {
  const { c, isDark, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const doc = POLICIES[slug];
  const scroll = useRef(null);
  const [offsets, setOffsets] = useState({});

  if (!doc) {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas }}>
        <StackHeader title="Help" />
        <EmptyState emoji="📄" title="Page not found" action="Go home" onAction={() => router.replace("/")} />
      </View>
    );
  }
  const accent = (ACCENTS[doc.accent] || ACCENTS.brand)[isDark ? "dark" : "light"];

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StackHeader title={doc.title} />
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <View style={[styles.hero, { backgroundColor: c.surface, borderColor: c.line }, shadow(1)]}>
          <Text style={[type.badge, { color: accent, letterSpacing: 1.4 }]}>{doc.eyebrow.toUpperCase()}</Text>
          <Text style={[type.screenTitle, { color: c.ink, marginTop: 4 }]}>{doc.title}</Text>
          <Text style={[type.body, { color: c.inkSoft, marginTop: 8 }]}>{doc.summary}</Text>
          <Text style={[type.caption, { color: c.muted, marginTop: 10 }]}>{doc.updated}</Text>
        </View>

        {/* Contents */}
        <View style={[styles.toc, { backgroundColor: c.surface, borderColor: c.line }]}>
          <Text style={[type.label, { color: c.ink, marginBottom: 6 }]}>On this page</Text>
          {doc.sections.map((section) => (
            <Tap
              key={section.id}
              haptic={false}
              onPress={() => scroll.current?.scrollTo({ y: Math.max(0, (offsets[section.id] || 0) - 8), animated: true })}
              style={styles.tocRow}
            >
              <Text style={[type.body, { fontSize: 13.5, color: c.inkSoft, flex: 1 }]}>{section.shortTitle || section.title}</Text>
              <ChevronRight size={15} color={c.muted} />
            </Tap>
          ))}
        </View>

        {doc.sections.map((section) => (
          <View
            key={section.id}
            onLayout={(event) => {
              const y = event.nativeEvent.layout.y;
              setOffsets((current) => (current[section.id] === y ? current : { ...current, [section.id]: y }));
            }}
            style={[styles.section, { backgroundColor: c.surface, borderColor: c.line }]}
          >
            <Text style={[type.sectionTitle, { color: c.ink }]}>{section.title}</Text>
            <View style={{ gap: 10, marginTop: 10 }}>
              {(section.blocks || []).map((block, i) => (
                <Block key={i} block={block} accent={accent} />
              ))}
            </View>
          </View>
        ))}

        <Text style={[type.label, { color: c.muted, marginTop: 8, marginBottom: 8 }]}>More policies</Text>
        <View style={[styles.toc, { backgroundColor: c.surface, borderColor: c.line, marginTop: 0 }]}>
          {ORDER.filter((item) => item.slug !== slug).map((item) => (
            <Tap key={item.slug} onPress={() => router.replace(`/pages/${item.slug}`)} style={styles.tocRow}>
              <Text style={[type.label, { fontSize: 14, color: c.ink, flex: 1 }]}>{item.label}</Text>
              <ChevronRight size={16} color={c.muted} />
            </Tap>
          ))}
          <Tap onPress={() => Linking.openURL(SUPPORT_WHATSAPP_URL)} style={styles.tocRow}>
            <Text style={[type.label, { fontSize: 14, color: "#16a34a", flex: 1 }]}>Questions? WhatsApp us</Text>
            <MessageCircle size={16} color="#16a34a" />
          </Tap>
          <Tap onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} style={styles.tocRow}>
            <Text style={[type.label, { fontSize: 14, color: c.ink, flex: 1 }]}>{SUPPORT_EMAIL}</Text>
            <Mail size={16} color={c.muted} />
          </Tap>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 4, gap: 12, width: "100%", maxWidth: 760, alignSelf: "center" },
  hero: { borderRadius: 24, borderWidth: 1, padding: 18 },
  toc: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10 },
  tocRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9 },
  section: { borderRadius: 20, borderWidth: 1, padding: 16 },
  note: { flexDirection: "row", gap: 10, padding: 12, borderRadius: 14, borderWidth: 1 },
  table: { borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  tr: { flexDirection: "row" },
  td: { flex: 1, paddingHorizontal: 10, paddingVertical: 8 },
  card: { borderRadius: 14, padding: 12, gap: 8 },
  link: { flexDirection: "row", alignItems: "center", gap: 8 },
});
