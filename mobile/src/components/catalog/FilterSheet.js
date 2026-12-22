import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { iconFor } from "../icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { AGE_BANDS } from "../../lib/format";
import { AUDIENCE_LABELS, BUDGETS, SORTS } from "../../lib/catalog";
import { Chip, IconButton, Tap } from "../ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const X = iconFor("close", "bold");

export const EMPTY_FILTERS = {
  sort: "popular",
  category: "",
  age: [],
  audience: [],
  budget: "",
  minPrice: "",
  maxPrice: "",
  brand: "",
  inStock: false,
  onSale: false,
};

/** How many filters (not sort) are on, for the badge on the Filter button. */
export function activeFilterCount(f) {
  return (
    (f.category ? 1 : 0) +
    f.age.length +
    f.audience.length +
    (f.budget || f.minPrice || f.maxPrice ? 1 : 0) +
    (f.brand ? 1 : 0) +
    (f.inStock ? 1 : 0) +
    (f.onSale ? 1 : 0)
  );
}

function toggle(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/**
 * The website's catalog filters (age, for, price, brand, stock, sale, sort) as a bottom sheet.
 * `facets` come from GET /products, so counts and brands match what the admin has in stock.
 */
export function FilterSheet({ visible, onClose, value, onApply, facets, categories = [], hide = [] }) {
  const { c, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(value);

  // Each time the sheet opens, start from the filters on screen.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(value);
  }

  const set = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const ageCounts = Object.fromEntries((facets?.ageBands || []).map((row) => [row.value, row.count]));
  const audienceRows = (facets?.audience || []).filter((row) => row.count > 0);
  const brands = (facets?.brands || []).filter((row) => row.value).slice(0, 24);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={onClose} accessibilityLabel="Close filters" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.wrap} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: Math.max(insets.bottom, 14) }, shadow(3)]}>
          <View style={[styles.grabber, { backgroundColor: c.line }]} />
          <View style={styles.head}>
            <Text style={[type.sectionTitle, { color: c.ink, flex: 1 }]}>Filter & sort</Text>
            <IconButton icon={X} label="Close" size={38} onPress={onClose} />
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 22 }} keyboardShouldPersistTaps="handled">
            <Group title="Sort by">
              {SORTS.map((option) => (
                <Chip key={option.id} label={option.label} active={draft.sort === option.id} onPress={() => set({ sort: option.id })} />
              ))}
            </Group>

            {categories.length && !hide.includes("category") ? (
              <Group title="Category">
                <Chip label="All" active={!draft.category} onPress={() => set({ category: "" })} />
                {categories.map((cat) => (
                  <Chip key={cat.slug} label={cat.name} icon={cat.emoji || undefined} active={draft.category === cat.slug} onPress={() => set({ category: draft.category === cat.slug ? "" : cat.slug })} />
                ))}
              </Group>
            ) : null}

            {!hide.includes("age") ? (
              <Group title="Age">
                {AGE_BANDS.map((band) => (
                  <Chip
                    key={band.id}
                    label={`${band.label} yrs${ageCounts[band.id] != null ? ` · ${ageCounts[band.id]}` : ""}`}
                    active={draft.age.includes(band.id)}
                    onPress={() => set({ age: toggle(draft.age, band.id) })}
                  />
                ))}
              </Group>
            ) : null}

            {!hide.includes("audience") && audienceRows.length ? (
              <Group title="For">
                {audienceRows.map((row) => (
                  <Chip
                    key={row.value}
                    label={`${AUDIENCE_LABELS[row.value] || row.value} · ${row.count}`}
                    active={draft.audience.includes(row.value)}
                    onPress={() => set({ audience: toggle(draft.audience, row.value) })}
                  />
                ))}
              </Group>
            ) : null}

            {!hide.includes("price") ? (
              <View style={{ gap: 10 }}>
                <Text style={[type.label, { color: c.ink, fontSize: 13.5 }]}>Price</Text>
                <View style={styles.chips}>
                  {BUDGETS.map((band) => (
                    <Chip
                      key={band.slug}
                      label={band.label}
                      active={draft.budget === band.slug}
                      onPress={() => set({ budget: draft.budget === band.slug ? "" : band.slug, minPrice: "", maxPrice: "" })}
                    />
                  ))}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <PriceInput label="Min" value={draft.minPrice} onChange={(text) => set({ minPrice: text, budget: "" })} placeholder={String(facets?.price?.min ?? 0)} />
                  <Text style={[type.body, { color: c.muted }]}>to</Text>
                  <PriceInput label="Max" value={draft.maxPrice} onChange={(text) => set({ maxPrice: text, budget: "" })} placeholder={String(facets?.price?.max ?? 10000)} />
                </View>
              </View>
            ) : null}

            {brands.length > 1 ? (
              <Group title="Brand">
                <Chip label="All brands" active={!draft.brand} onPress={() => set({ brand: "" })} />
                {brands.map((row) => (
                  <Chip key={row.value} label={`${row.value} · ${row.count}`} active={draft.brand === row.value} onPress={() => set({ brand: draft.brand === row.value ? "" : row.value })} />
                ))}
              </Group>
            ) : null}

            <View style={[styles.toggles, { borderColor: c.line }]}>
              <ToggleRow label="In stock only" hint={facets?.inStock != null ? `${facets.inStock} items` : null} value={draft.inStock} onChange={(v) => set({ inStock: v })} />
              {!hide.includes("onSale") ? (
                <ToggleRow label="On sale" hint={facets?.onSale != null ? `${facets.onSale} deals` : null} value={draft.onSale} onChange={(v) => set({ onSale: v })} border />
              ) : null}
            </View>
          </ScrollView>

          <View style={[styles.foot, { borderColor: c.line }]}>
            <Tap onPress={() => setDraft({ ...EMPTY_FILTERS, sort: draft.sort })} style={[styles.reset, { borderColor: c.line }]}>
              <Text style={[type.button, { color: c.ink }]}>Reset</Text>
            </Tap>
            <Tap
              haptic="medium"
              onPress={() => {
                onApply(draft);
                onClose();
              }}
              style={[styles.apply, { backgroundColor: c.brand }]}
            >
              <Text style={[type.button, { color: c.onBrand }]}>Show results</Text>
            </Tap>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Group({ title, children }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <Text style={[type.label, { color: c.ink, fontSize: 13.5 }]}>{title}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

function PriceInput({ label, value, onChange, placeholder }) {
  const { c } = useTheme();
  return (
    <View style={[styles.price, { backgroundColor: c.sunken }]}>
      <Text style={[type.caption, { color: c.muted }]}>{label} Rs</Text>
      <TextInput
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, 7))}
        keyboardType="number-pad"
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        style={[type.label, { fontSize: 15, color: c.ink, flex: 1, paddingVertical: 0, outlineStyle: "none" }]}
      />
    </View>
  );
}

function ToggleRow({ label, hint, value, onChange, border }) {
  const { c } = useTheme();
  return (
    <View style={[styles.toggleRow, border ? { borderTopWidth: 1, borderColor: c.line } : null]}>
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { fontSize: 14, color: c.ink }]}>{label}</Text>
        {hint ? <Text style={[type.caption, { color: c.muted }]}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.brand, false: c.line }} thumbColor="#ffffff" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end" },
  sheet: { maxHeight: "88%", borderTopLeftRadius: 28, borderTopRightRadius: 28, width: "100%", maxWidth: 640, alignSelf: "center" },
  grabber: { width: 40, height: 5, borderRadius: 3, alignSelf: "center", marginTop: 8 },
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  price: { flex: 1, height: 52, borderRadius: 14, paddingHorizontal: 14, justifyContent: "center", gap: 1 },
  toggles: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14 },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  foot: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1 },
  reset: { flex: 1, height: 52, borderRadius: 16, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  apply: { flex: 2, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
