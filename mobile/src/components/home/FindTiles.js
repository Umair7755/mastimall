import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { iconFor } from "../icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { assetUrl } from "../../lib/api";
import { AGE_BANDS } from "../../lib/format";
import { AGE_ART, AUDIENCES, BUDGETS } from "../../lib/catalog";
import { Tap } from "../ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const Cake = iconFor("cake", "fill");
const Sparkles = iconFor("sparkle", "fill");
const Wallet = iconFor("wallet", "fill");

/** Picture tiles like the website's AudienceTiles / AgePicker / BudgetTiles (art from the website's /art folder). */
function Tile({ label, sub, image, color, onPress, width = 104 }) {
  const { c, isDark } = useTheme();
  return (
    <Tap onPress={onPress} style={[styles.tile, { width, backgroundColor: isDark ? c.surface : color }, isDark ? { borderWidth: 1, borderColor: c.line } : null]}>
      <View style={[styles.art, { height: width * 0.72 }, isDark ? { backgroundColor: color, borderRadius: 14, opacity: 0.92 } : null]}>
        {image ? <Image source={{ uri: assetUrl(image) }} style={{ width: "100%", height: "100%" }} contentFit="contain" transition={200} /> : null}
      </View>
      <Text style={[type.label, { fontSize: 13.5, color: c.ink, textAlign: "center" }]} numberOfLines={1}>
        {label}
      </Text>
      {sub ? (
        <Text style={[type.caption, { color: c.muted, textAlign: "center" }]} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </Tap>
  );
}

function Row({ title, Icon, iconBg, children }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.rowHead}>
        <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
          <Icon size={13} color="#fff" strokeWidth={2.6} />
        </View>
        <Text style={[type.label, { fontSize: 13.5, color: c.ink }]}>{title}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}>
        {children}
      </ScrollView>
    </View>
  );
}

/** "Find faster": who / age / budget (toys) or type / budget (decor). department scopes the budget links. */
export function FindTiles({ groups = ["audience", "age", "budget"], department, categories = [] }) {
  const deptQuery = department ? `&department=${department}` : "";
  return (
    <View style={{ gap: 18 }}>
      {groups.includes("audience") ? (
        <Row title="Who is it for?" Icon={Sparkles} iconBg="#4f46e5">
          {AUDIENCES.map((item) => (
            <Tile key={item.slug} label={item.label} sub={item.caption} image={item.image} color={item.color} width={128} onPress={() => router.push(`/products?audience=${item.slug}&excludeAdult=1`)} />
          ))}
        </Row>
      ) : null}
      {groups.includes("category") && categories.length ? (
        <Row title="Shop by type" Icon={Sparkles} iconBg="#0f766e">
          {categories.map((cat) => (
            <Tile
              key={cat.slug}
              label={cat.name}
              sub={cat.emoji || ""}
              image={cat.image}
              color={cat.color || "#E2F6F2"}
              onPress={() => router.push(`/products?department=${department}&category=${cat.slug}`)}
            />
          ))}
        </Row>
      ) : null}
      {groups.includes("age") ? (
        <Row title="Pick an age" Icon={Cake} iconBg="#f59e0b">
          {AGE_BANDS.map((band) => (
            <Tile
              key={band.id}
              label={`${band.label} yrs`}
              sub={band.hint}
              image={AGE_ART[band.id]?.image}
              color={AGE_ART[band.id]?.color || "#EEF0FF"}
              width={96}
              onPress={() => router.push(`/products?age=${band.id}${band.id !== "12-plus" ? "&excludeAdult=1" : ""}${deptQuery}`)}
            />
          ))}
        </Row>
      ) : null}
      {groups.includes("budget") ? (
        <Row title="Shop by budget" Icon={Wallet} iconBg="#059669">
          {BUDGETS.map((band) => (
            <Tile
              key={band.slug}
              label={`Rs ${band.amount.toLocaleString("en-PK")}`}
              sub={band.sub}
              image={band.image}
              color={band.color}
              width={116}
              onPress={() => router.push(`/products?budget=${band.slug}${deptQuery}`)}
            />
          ))}
        </Row>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 20, padding: 8, paddingBottom: 10, gap: 1 },
  art: { width: "100%", marginBottom: 6 },
  rowHead: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20 },
  rowIcon: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
});
