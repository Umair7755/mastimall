import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Linking, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { iconFor } from "../components/icons";
import { useTheme } from "../theme/ThemeProvider";
import { type } from "../theme/tokens";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { WHATSAPP_HELP_URL } from "../content/contact";
import { StackHeader } from "../components/StackHeader";
import { Tap, tapFeedback } from "../components/ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const MessageCircle = iconFor("whatsapp");
const SendHorizontal = iconFor("send", "fill");

const POLL_MS = 3000;

/** The live-chat thread on this phone (same API as the website's help chat; the admin replies from Support). */
const useSupportThread = create(
  persist(
    (set) => ({
      publicId: "",
      name: "",
      phone: "",
      save: (patch) => set(patch),
      reset: () => set({ publicId: "" }),
    }),
    { name: "mastimall-support-thread", storage: createJSONStorage(() => AsyncStorage) }
  )
);

function newId() {
  let id = "";
  for (let i = 0; i < 24; i += 1) id += Math.floor(Math.random() * 16).toString(16);
  return id;
}

function timeOf(value) {
  try {
    return new Date(value).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function SupportChat() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const thread = useSupportThread();
  const [messages, setMessages] = useState([]);
  const [name, setName] = useState(thread.name || user?.name || "");
  const [phone, setPhone] = useState(thread.phone || user?.phone || "");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const started = Boolean(thread.publicId);

  const load = useCallback(
    async (markRead) => {
      if (!thread.publicId) return;
      try {
        const data = await api(`/support/threads/${thread.publicId}${markRead ? "?markRead=1" : ""}`);
        setMessages(data.messages || []);
      } catch (err) {
        if (err.status === 404) thread.reset();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [thread.publicId]
  );

  useFocusEffect(
    useCallback(() => {
      load(true);
      const timer = setInterval(() => load(false), POLL_MS);
      return () => clearInterval(timer);
    }, [load])
  );

  useEffect(() => {
    if (messages.length) setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
  }, [messages.length]);

  async function send() {
    const body = text.trim();
    setError("");
    if (!body) return;
    if (!started) {
      if (name.trim().length < 2) return setError("Please add your name.");
      const digits = phone.replace(/\D/g, "");
      if (digits.length < 10) return setError("Phone number should look like 03XX-XXXXXXX.");
      if (body.length < 4) return setError("Please write a little more so we can help.");
    }
    setBusy(true);
    try {
      if (!started) {
        const publicId = newId();
        const data = await api("/support/threads", { method: "POST", body: JSON.stringify({ name: name.trim(), phone, body, publicId }) });
        thread.save({ publicId: data.thread?.publicId || publicId, name: name.trim(), phone });
        setMessages(data.messages || []);
      } else {
        const data = await api(`/support/threads/${thread.publicId}/messages`, { method: "POST", body: JSON.stringify({ body }) });
        setMessages((current) => [...current, data.message]);
      }
      setText("");
      tapFeedback();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.canvas }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StackHeader
        title="Live chat"
        subtitle="A Masti Mall teammate replies here"
        right={
          <Tap onPress={() => Linking.openURL(WHATSAPP_HELP_URL)} accessibilityLabel="WhatsApp" style={[styles.wa, { backgroundColor: c.successSoft }]}>
            <MessageCircle size={19} color={c.success} />
          </Tap>
        }
      />
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { flexGrow: 1 }]}
        ListEmptyComponent={
          <View style={[styles.intro, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Text style={{ fontSize: 36 }}>👋</Text>
            <Text style={[type.sectionTitle, { color: c.ink, textAlign: "center" }]}>How can we help?</Text>
            <Text style={[type.body, { color: c.muted, textAlign: "center" }]}>
              Ask about an order, delivery or a toy. Leave your name and phone so we can reach you if you close the app.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const mine = item.from === "customer";
          const system = item.from === "system";
          return (
            <View style={[styles.bubbleRow, { justifyContent: mine ? "flex-end" : "flex-start" }]}>
              <View
                style={[
                  styles.bubble,
                  mine ? { backgroundColor: c.brand, borderBottomRightRadius: 6 } : { backgroundColor: system ? c.accentSoft : c.surface, borderColor: c.line, borderWidth: system ? 0 : 1, borderBottomLeftRadius: 6 },
                ]}
              >
                <Text style={[type.body, { color: mine ? c.onBrand : c.ink }]}>{item.body}</Text>
                <Text style={[type.caption, { fontSize: 10.5, color: mine ? "rgba(255,255,255,0.7)" : c.muted, marginTop: 2, alignSelf: "flex-end" }]}>{timeOf(item.createdAt)}</Text>
              </View>
            </View>
          );
        }}
      />

      <View style={[styles.composer, { backgroundColor: c.surface, borderColor: c.line, paddingBottom: Math.max(insets.bottom, 10) }]}>
        {!started ? (
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={c.muted} maxLength={80} style={[type.body, styles.small, { backgroundColor: c.sunken, color: c.ink }]} />
            <TextInput value={phone} onChangeText={setPhone} placeholder="03XX-XXXXXXX" keyboardType="phone-pad" placeholderTextColor={c.muted} maxLength={20} style={[type.body, styles.small, { backgroundColor: c.sunken, color: c.ink }]} />
          </View>
        ) : null}
        {error ? <Text style={[type.caption, { color: c.sale }]}>{error}</Text> : null}
        <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Type a message…"
            placeholderTextColor={c.muted}
            multiline
            maxLength={2000}
            style={[type.body, styles.input, { backgroundColor: c.sunken, color: c.ink }]}
          />
          <Tap onPress={send} disabled={busy || !text.trim()} accessibilityLabel="Send" style={[styles.send, { backgroundColor: c.brand }]}>
            <SendHorizontal size={19} color={c.onBrand} />
          </Tap>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wa: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  list: { paddingHorizontal: 16, paddingVertical: 8, gap: 8, width: "100%", maxWidth: 760, alignSelf: "center" },
  intro: { alignItems: "center", gap: 6, padding: 20, borderRadius: 22, borderWidth: 1, marginTop: 12 },
  bubbleRow: { flexDirection: "row" },
  bubble: { maxWidth: "82%", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  composer: { borderTopWidth: 1, paddingHorizontal: 12, paddingTop: 10, gap: 8 },
  small: { flex: 1, height: 44, borderRadius: 14, paddingHorizontal: 14, outlineStyle: "none" },
  input: { flex: 1, minHeight: 46, maxHeight: 120, borderRadius: 16, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, outlineStyle: "none" },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
});
