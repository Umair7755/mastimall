import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Redirect } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { useAuth } from "../../store/auth";
import { api } from "../../lib/api";
import { isPkMobile, normalizePhone, useMe } from "../../lib/account";
import { ActionButton, Card, CardTitle, Field, Notice, ScreenHeader } from "../../components/account/kit";

// Phosphor icons (duotone) with lucide-style props.
const KeyRound = iconFor("key");
const Mail = iconFor("mail");
const Save = iconFor("save");
const UserRound = iconFor("user");

export default function ProfileScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const token = useAuth((state) => state.token);
  const user = useAuth((state) => state.user);
  useMe();
  // What the shopper typed; until then the saved profile (kept fresh by useMe).
  const [draft, setDraft] = useState(null);
  const profile = draft || { name: user?.name || "", phone: user?.phone || "" };
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);


  if (!token) return <Redirect href="/sign-in" />;

  async function saveProfile() {
    setMessage("");
    setError("");
    if (profile.name.trim().length < 2) {
      setError("Enter your name.");
      return;
    }
    if (!isPkMobile(profile.phone)) {
      setError("Phone number should look like 03XX-XXXXXXX.");
      return;
    }
    setSaving(true);
    try {
      const data = await api("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ name: profile.name.trim(), phone: normalizePhone(profile.phone) }),
      });
      useAuth.getState().setUser(data.customer);
      setDraft(null);
      setMessage("Profile saved.");
      queryClient.invalidateQueries({ queryKey: ["account"] });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function savePassword() {
    setPasswordMsg("");
    setPasswordError("");
    if (password.length < 8) {
      setPasswordError("Use at least 8 characters.");
      return;
    }
    setSavingPassword(true);
    try {
      const data = await api("/auth/password", { method: "POST", body: JSON.stringify({ password }) });
      useAuth.getState().setUser(data.customer);
      setPassword("");
      setPasswordMsg("Password saved. You can now sign in with your phone or email.");
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScreenHeader title="Profile & password" subtitle="Details for your deliveries" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 16, width: "100%", maxWidth: 560, alignSelf: "center" }}
        >
          <Card style={{ gap: 14 }}>
            <CardTitle icon={UserRound} title="Profile" hint="Name and phone for deliveries." />
            <Field
              label="Name"
              value={profile.name}
              onChangeText={(name) => {
                setDraft({ ...profile, name });
              }}
              autoComplete="name"
              textContentType="name"
            />
            <Field
              label="Phone"
              hint="03XX-XXXXXXX"
              value={profile.phone}
              onChangeText={(phone) => {
                setDraft({ ...profile, phone });
              }}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
            />
            {user?.email ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.sunken, borderRadius: 12, padding: 12 }}>
                <Mail size={16} color={c.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.caption, { color: c.muted }]}>Email (sign-in)</Text>
                  <Text numberOfLines={1} style={[type.label, { fontSize: 13.5, color: c.ink }]}>
                    {user.email}
                  </Text>
                </View>
              </View>
            ) : null}
            <Notice text={error} />
            <Notice text={message} kind="success" />
            <ActionButton label="Save profile" icon={Save} busy={saving} onPress={saveProfile} />
          </Card>

          {user?.hasPassword === false ? (
            <Card style={{ gap: 14, borderStyle: "dashed", borderColor: c.brand }}>
              <CardTitle icon={KeyRound} title="Set a password" hint="Your account was made when you placed your order. Add a password to sign in on other phones too." />
              <Field
                label="New password"
                hint="At least 8 characters."
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  setPasswordError("");
                }}
                error={passwordError}
                secure
                autoComplete="new-password"
                textContentType="newPassword"
              />
              <Notice text={passwordMsg} kind="success" />
              <ActionButton label="Save password" busy={savingPassword} onPress={savePassword} />
            </Card>
          ) : (
            <Card style={{ gap: 6 }}>
              <CardTitle icon={KeyRound} title="Password" hint={user?.hasPassword ? "Your password is set. Use your phone or email to sign in." : "You sign in with Google."} tone={c.successSoft} iconColor={c.success} />
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
