import { useCallback, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { X } from "../components/glyphs";
import { iconFor } from "../components/icons";
import { useTheme } from "../theme/ThemeProvider";
import { type } from "../theme/tokens";
import { IconButton, Logo, Tap } from "../components/ui";
import { ActionButton, Field, Notice } from "../components/account/kit";
import { GoogleButton } from "../components/account/GoogleButton";
import { CodeSteps } from "../components/account/CodeSteps";
import { AUTH_ERROR_FIELDS, EMAIL_RE, isPkMobile, leaveSignIn, registerAccount, signInWithPassword } from "../lib/account";

// Phosphor icons (duotone) with lucide-style props.
const Gift = iconFor("gift");
const Package = iconFor("package");
const Sparkles = iconFor("sparkle");

const EMPTY = { identifier: "", name: "", email: "", phone: "", password: "", confirm: "" };

function Perk({ icon: Icon, text }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Icon size={13} color="#fbbf24" strokeWidth={2.4} />
      <Text style={[type.caption, { color: "rgba(255,255,255,0.88)" }]}>{text}</Text>
    </View>
  );
}

export default function SignInScreen() {
  const { c, radius, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const [mode, setMode] = useState(params.mode === "register" ? "register" : "login");
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [busy, setBusy] = useState(false);
  /** null, or waiting for an emailed code: { purpose: "signup" | "reset", verify } (reset starts without verify). */
  const [step, setStep] = useState(null);
  const scroll = useRef(null);
  const passwordRef = useRef(null);

  const next = typeof params.next === "string" ? params.next : "";
  const done = useCallback(() => leaveSignIn(next), [next]);

  function set(name) {
    return (value) => {
      setForm((current) => ({ ...current, [name]: value }));
      setErrors((current) => (current[name] ? { ...current, [name]: "" } : current));
    };
  }

  function switchMode(target) {
    if (target === mode) return;
    setMode(target);
    setError("");
    setErrorCode("");
    setErrors({});
    // Carry what they typed across, like the website.
    setForm((current) => {
      if (target === "register" && current.identifier) {
        const id = current.identifier.trim();
        return id.includes("@") ? { ...current, email: current.email || id } : { ...current, phone: current.phone || id };
      }
      if (target === "login" && !current.identifier) return { ...current, identifier: current.email || current.phone || "" };
      return current;
    });
  }

  function validate() {
    const next = {};
    if (mode === "login") {
      const id = form.identifier.trim();
      if (!id) next.identifier = "Enter your email or phone number.";
      else if (!id.includes("@") && !isPkMobile(id)) next.identifier = "Enter a valid email or a phone like 03XX-XXXXXXX.";
      if (!form.password) next.password = "Enter your password.";
      return next;
    }
    if (form.name.trim().length < 2) next.name = "Enter your name.";
    if (!isPkMobile(form.phone)) next.phone = "Phone number should look like 03XX-XXXXXXX.";
    if (!EMAIL_RE.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (form.password.length < 8) next.password = "Use at least 8 characters.";
    if (form.confirm !== form.password) next.confirm = "Passwords do not match.";
    return next;
  }

  async function submit() {
    setError("");
    setErrorCode("");
    const found = validate();
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setBusy(true);
    try {
      const result = mode === "login" ? await signInWithPassword(form.identifier, form.password) : await registerAccount(form);
      if (result.verify) {
        setStep({ purpose: "signup", verify: result.verify });
        scroll.current?.scrollTo({ y: 0, animated: true });
        return;
      }
      setForm(EMPTY);
      done();
    } catch (err) {
      const field = AUTH_ERROR_FIELDS[err.code];
      if (field) setErrors({ [field]: err.message });
      else setError(err.message);
      setErrorCode(err.code || "");
    } finally {
      setBusy(false);
    }
  }

  const login = mode === "login";

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.canvas }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32, flexGrow: 1 }}
      >
        <LinearGradient
          colors={isDark ? ["#1e1b5c", "#2c2585", "#3b2f9e"] : ["#3a2fb8", "#5b4cf0", "#7b61ff"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 54 }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={styles.logoPill}>
              <Logo height={30} />
            </View>
            <IconButton icon={X} label="Close" tone="glass" size={38} onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/account"))} />
          </View>
          <Text style={[type.screenTitle, { color: "#fff", marginTop: 18 }]}>{step ? (step.purpose === "reset" ? "Reset your password" : "Check your email") : login ? "Welcome back!" : "Join Masti Mall"}</Text>
          <Text style={[type.body, { color: "rgba(255,255,255,0.85)", marginTop: 4 }]}>
            {step ? "We email you a 6-digit code to keep your account safe." : login ? "Sign in to see your orders, rewards and saved details." : "Create your account in a minute. Same account as the website."}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6, marginTop: 12 }}>
            <Perk icon={Package} text="Track orders" />
            <Perk icon={Gift} text="10% welcome-back" />
            <Perk icon={Sparkles} text="Game credits" />
          </View>
        </LinearGradient>

        <View style={{ paddingHorizontal: 16, marginTop: -36, width: "100%", maxWidth: 520, alignSelf: "center" }}>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line, borderRadius: radius.xl }]}>
            {step ? (
              <CodeSteps
                step={step}
                identifier={form.identifier}
                onDone={done}
                onBack={() => setStep(null)}
                onRegister={() => {
                  setStep(null);
                  switchMode("register");
                }}
              />
            ) : (
              <>
                <View style={[styles.segment, { backgroundColor: c.sunken }]}>
                  {[
                    ["login", "Sign in"],
                    ["register", "Create account"],
                  ].map(([id, label]) => {
                    const active = mode === id;
                    return (
                      <Tap
                        key={id}
                        onPress={() => switchMode(id)}
                        haptic={false}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        style={[styles.segmentItem, active ? { backgroundColor: c.surface, borderColor: c.line, borderWidth: isDark ? 1 : 0 } : null]}
                      >
                        <Text style={[type.label, { fontSize: 13.5, color: active ? c.ink : c.muted }]}>{label}</Text>
                      </Tap>
                    );
                  })}
                </View>

                <GoogleButton onSignedIn={done} />

                <View style={styles.orRow}>
                  <View style={[styles.orLine, { backgroundColor: c.line }]} />
                  <Text style={[type.badge, { color: c.muted, letterSpacing: 1 }]}>OR</Text>
                  <View style={[styles.orLine, { backgroundColor: c.line }]} />
                </View>

                {login ? (
                  <>
                    <Field
                      label="Email or phone"
                      value={form.identifier}
                      onChangeText={set("identifier")}
                      error={errors.identifier}
                      placeholder="you@email.com or 03XX-XXXXXXX"
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      autoComplete="username"
                      textContentType="username"
                      returnKeyType="next"
                      onSubmitEditing={() => passwordRef.current?.focus()}
                    />
                    <Field
                      label="Password"
                      value={form.password}
                      onChangeText={set("password")}
                      error={errors.password}
                      secure
                      inputRef={passwordRef}
                      autoComplete="current-password"
                      textContentType="password"
                      returnKeyType="go"
                      onSubmitEditing={submit}
                    />
                    <Tap onPress={() => setStep({ purpose: "reset" })} haptic={false} hitSlop={10} style={{ alignSelf: "flex-start" }}>
                      <Text style={[type.caption, { fontSize: 13, fontFamily: "Nunito_700Bold", color: c.brand }]}>Forgot password?</Text>
                    </Tap>
                  </>
                ) : (
                  <>
                    <Field label="Name" value={form.name} onChangeText={set("name")} error={errors.name} autoComplete="name" textContentType="name" placeholder="Your name" />
                    <Field
                      label="Phone"
                      value={form.phone}
                      onChangeText={set("phone")}
                      error={errors.phone}
                      hint="03XX-XXXXXXX"
                      keyboardType="phone-pad"
                      autoComplete="tel"
                      textContentType="telephoneNumber"
                      placeholder="03XX-XXXXXXX"
                    />
                    <Field
                      label="Email"
                      value={form.email}
                      onChangeText={set("email")}
                      error={errors.email}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      textContentType="emailAddress"
                      placeholder="you@email.com"
                    />
                    <Field
                      label="Password"
                      value={form.password}
                      onChangeText={set("password")}
                      error={errors.password}
                      hint="At least 8 characters."
                      secure
                      autoComplete="new-password"
                      textContentType="newPassword"
                    />
                    <Field
                      label="Confirm password"
                      value={form.confirm}
                      onChangeText={set("confirm")}
                      error={errors.confirm}
                      secure
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="go"
                      onSubmitEditing={submit}
                    />
                  </>
                )}

                <Notice text={error} />
                {errorCode === "ACCOUNT_NOT_FOUND" || errorCode === "NO_PASSWORD" ? (
                  <Tap onPress={() => switchMode("register")} haptic={false} style={{ alignSelf: "flex-start" }}>
                    <Text style={[type.caption, { fontSize: 13, color: c.muted }]}>
                      New to Masti Mall? <Text style={{ fontFamily: "Nunito_700Bold", color: c.brand }}>Create an account</Text>
                    </Text>
                  </Tap>
                ) : null}

                <ActionButton label={login ? "Sign in" : "Create account"} busy={busy} onPress={submit} style={{ marginTop: 4 }} />

                <Text style={[type.caption, { color: c.muted, textAlign: "center" }]}>
                  {login ? "No account yet? " : "Already have an account? "}
                  <Text onPress={() => switchMode(login ? "register" : "login")} style={{ fontFamily: "Nunito_700Bold", color: c.brand }}>
                    {login ? "Create one" : "Sign in"}
                  </Text>
                </Text>
              </>
            )}
          </View>

          {step ? null : (
            <Text style={[type.caption, { color: c.muted, textAlign: "center", marginTop: 16, paddingHorizontal: 20 }]}>
              Ordered before without an account? Tap Create account with the same phone number to set a password.
            </Text>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  logoPill: { backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  card: { borderWidth: 1, padding: 16, gap: 14 },
  segment: { flexDirection: "row", borderRadius: 14, padding: 4 },
  segmentItem: { flex: 1, height: 40, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  orRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  orLine: { flex: 1, height: 1 },
});
