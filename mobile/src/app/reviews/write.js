import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { api, productImage } from "../../lib/api";
import { useProduct } from "../../lib/queries";
import { useSession } from "../../lib/session";
import { StackHeader, goBack } from "../../components/StackHeader";
import { Tap, tapFeedback } from "../../components/ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const CheckCircle2 = iconFor("checkCircle");
const Star = iconFor("star", "regular");

const WORDS = ["", "Not good", "Could be better", "It's okay", "Really good", "Loved it!"];

export default function WriteReview() {
  const { slug } = useLocalSearchParams();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const product = useProduct(slug).data?.product;
  const [rating, setRating] = useState(5);
  const [name, setName] = useState(user?.name || "");
  const [city, setCity] = useState(user?.city || "");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    setError("");
    if (name.trim().length < 2) return setError("Please add your name.");
    if (text.trim().length < 8) return setError("Please write a short review (at least 8 letters).");
    setBusy(true);
    try {
      await api(`/products/${encodeURIComponent(slug)}/reviews`, {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), city: city.trim(), title: title.trim(), text: text.trim(), rating }),
      });
      tapFeedback("success");
      setDone(true);
      queryClient.invalidateQueries({ queryKey: ["product", slug] });
      queryClient.invalidateQueries({ queryKey: ["product-reviews", slug] });
      queryClient.invalidateQueries({ queryKey: ["store-reviews"] });
    } catch (err) {
      setError(err.message || "Could not save your review.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas }}>
        <StackHeader title="Thank you!" />
        <View style={styles.done}>
          <CheckCircle2 size={64} color={c.success} strokeWidth={1.8} />
          <Text style={[type.screenTitle, { color: c.ink, textAlign: "center" }]}>Your review is live</Text>
          <Text style={[type.body, { color: c.muted, textAlign: "center" }]}>Thanks for helping other parents choose.</Text>
          <Tap onPress={() => goBack()} haptic="medium" style={[styles.submit, { backgroundColor: c.brand, alignSelf: "stretch" }]}>
            <Text style={[type.button, { color: c.onBrand }]}>Back to the toy</Text>
          </Tap>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.canvas }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StackHeader title="Write a review" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]} keyboardShouldPersistTaps="handled">
        {product ? (
          <View style={[styles.product, { backgroundColor: c.surface, borderColor: c.line }]}>
            <View style={[styles.thumb, { backgroundColor: c.sunken }]}>
              {productImage(product) ? <Image source={{ uri: productImage(product) }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : null}
            </View>
            <Text style={[type.cardTitle, { color: c.ink, flex: 1 }]} numberOfLines={2}>
              {product.title}
            </Text>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line, alignItems: "center" }]}>
          <Text style={[type.label, { color: c.muted }]}>How did your little one like it?</Text>
          <View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Tap key={n} onPress={() => setRating(n)} accessibilityLabel={`${n} star${n > 1 ? "s" : ""}`} style={{ padding: 4 }}>
                <Star size={36} color={n <= rating ? c.sunDeep : c.line} fill={n <= rating ? c.sun : "transparent"} strokeWidth={1.8} />
              </Tap>
            ))}
          </View>
          <Text style={[type.label, { fontSize: 14, color: c.ink, marginTop: 6 }]}>{WORDS[rating]}</Text>
        </View>

        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line, gap: 12 }]}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Field label="Your name" value={name} onChange={setName} placeholder="Ayesha" style={{ flex: 1 }} max={60} />
            <Field label="City" value={city} onChange={setCity} placeholder="Lahore" style={{ flex: 1 }} max={60} />
          </View>
          <Field label="Title (optional)" value={title} onChange={setTitle} placeholder="Kids loved it" max={80} />
          <Field label="Review" value={text} onChange={setText} placeholder="Tell other parents what you liked…" multiline max={800} />
          {error ? <Text style={[type.label, { color: c.sale }]}>{error}</Text> : null}
          <Tap onPress={submit} disabled={busy} haptic="medium" style={[styles.submit, { backgroundColor: c.sun }]}>
            <Text style={[type.button, { color: "#17171c" }]}>{busy ? "Sending…" : "Post review"}</Text>
          </Tap>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, value, onChange, placeholder, multiline, style, max }) {
  const { c } = useTheme();
  return (
    <View style={[{ gap: 6 }, style]}>
      <Text style={[type.label, { color: c.inkSoft }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        multiline={multiline}
        maxLength={max}
        textAlignVertical={multiline ? "top" : "center"}
        style={[
          type.body,
          { fontSize: 15, color: c.ink, backgroundColor: c.sunken, borderRadius: 14, paddingHorizontal: 14, outlineStyle: "none" },
          multiline ? { minHeight: 120, paddingTop: 12, paddingBottom: 12 } : { height: 48 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 4, gap: 12, width: "100%", maxWidth: 640, alignSelf: "center" },
  product: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 18, borderWidth: 1 },
  thumb: { width: 52, height: 52, borderRadius: 12, overflow: "hidden" },
  card: { borderRadius: 22, borderWidth: 1, padding: 16 },
  submit: { height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", marginTop: 4 },
  done: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 32, maxWidth: 480, alignSelf: "center", width: "100%" },
});

