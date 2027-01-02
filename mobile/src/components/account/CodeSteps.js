import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { Tap } from "../ui";
import { ActionButton, Field, Notice } from "./kit";
import { EMAIL_RE, askPasswordCode, confirmEmailCode, isPkMobile, resendEmailCode, resetPassword } from "../../lib/account";

/** The emailed-code steps of sign-up and "Forgot password?" (same as the website's account page). */
export function CodeSteps({ step, identifier: typed, onDone, onBack, onRegister }) {
  const { c } = useTheme();
  const reset = step.purpose === "reset";
  const [verify, setVerify] = useState(step.verify || null);
  const [resendAt, setResendAt] = useState(() => Date.now() + (step.verify?.resendIn || 0) * 1000);
  const [now, setNow] = useState(() => Date.now());
  const [identifier, setIdentifier] = useState(typed || "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  function codeSent(next) {
    setVerify(next);
    setNow(Date.now());
    setResendAt(Date.now() + next.resendIn * 1000);
    setCode("");
  }

  async function run(task) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setProblem("");
    setNote("");
    setErrors({});
    try {
      await task();
    } catch (error) {
      if (String(error.code || "").startsWith("CODE_") && verify) {
        setErrors({ code: error.message });
        setCode("");
      } else setProblem(error.message);
      setMissing(error.code === "ACCOUNT_NOT_FOUND");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function askCode() {
    const id = identifier.trim();
    setMissing(false);
    if (!(id.includes("@") ? EMAIL_RE.test(id) : isPkMobile(id))) {
      setErrors({ identifier: "Enter a valid email or a phone like 03XX-XXXXXXX." });
      return;
    }
    run(async () => codeSent(await askPasswordCode(id)));
  }

  function submitCode(value = code) {
    const found = {};
    if (value.length !== 6) found.code = "Enter the 6 numbers from the email.";
    if (reset && password.length < 8) found.password = "Use at least 8 characters.";
    if (reset && password !== confirm) found.confirm = "Passwords do not match.";
    setErrors(found);
    if (Object.keys(found).length) return;
    run(async () => {
      if (reset) await resetPassword(verify.ticket, value, password);
      else await confirmEmailCode(verify.ticket, value);
      onDone();
    });
  }

  const link = { fontFamily: "Nunito_700Bold", fontSize: 13, color: c.brand };
  const back = (
    <Tap onPress={onBack} haptic={false} hitSlop={10} style={{ alignSelf: "center", paddingVertical: 6 }}>
      <Text style={[type.caption, link]}>{reset ? "Back to sign in" : "Use a different email"}</Text>
    </Tap>
  );

  if (!verify) {
    return (
      <>
        <Text style={[type.body, { color: c.inkSoft }]}>Enter your email or phone number. We will email you a code to choose a new password.</Text>
        <Field
          label="Email or phone"
          value={identifier}
          onChangeText={setIdentifier}
          error={errors.identifier}
          placeholder="you@email.com or 03XX-XXXXXXX"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="username"
          returnKeyType="go"
          onSubmitEditing={askCode}
        />
        <Notice text={problem} />
        {missing ? (
          <Tap onPress={onRegister} haptic={false} hitSlop={10} style={{ alignSelf: "flex-start" }}>
            <Text style={[type.caption, link]}>Create an account</Text>
          </Tap>
        ) : null}
        <ActionButton label="Email me a code" busy={busy} onPress={askCode} />
        {back}
      </>
    );
  }

  return (
    <>
      <Text style={[type.body, { color: c.inkSoft }]}>
        We sent a 6-digit code to <Text style={{ fontFamily: "Nunito_700Bold", color: c.ink }}>{verify.email}</Text>. It works for {verify.minutes} minutes.
      </Text>
      <Field
        label="6-digit code"
        value={code}
        onChangeText={(value) => {
          const next = value.replace(/\D/g, "").slice(0, 6);
          setCode(next);
          setErrors((current) => ({ ...current, code: "" }));
          // Sign-up has nothing else to fill in, so the sixth number sends it.
          if (!reset && next.length === 6 && next !== code) submitCode(next);
        }}
        error={errors.code}
        placeholder="000000"
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus
      />
      {reset ? (
        <>
          <Field label="New password" value={password} onChangeText={setPassword} error={errors.password} hint="At least 8 characters." secure autoComplete="new-password" textContentType="newPassword" />
          <Field label="Confirm password" value={confirm} onChangeText={setConfirm} error={errors.confirm} secure autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={() => submitCode()} />
        </>
      ) : null}
      <Notice text={problem} />
      <Notice text={note} kind="success" />
      <ActionButton label={reset ? "Save new password" : "Confirm and continue"} busy={busy} onPress={() => submitCode()} />
      <View style={{ alignItems: "center", gap: 6 }}>
        <Text style={[type.caption, { color: c.muted, textAlign: "center" }]}>No email? Look in your spam or promotions folder.</Text>
        {wait > 0 ? (
          <Text style={[type.caption, { color: c.muted, paddingVertical: 6 }]}>You can get a new code in {wait} seconds</Text>
        ) : (
          <Tap
            haptic={false}
            hitSlop={10}
            style={{ paddingVertical: 6 }}
            onPress={() =>
              run(async () => {
                codeSent(await resendEmailCode(verify.ticket, step.purpose));
                setNote("New code sent. Older codes no longer work.");
              })
            }
          >
            <Text style={[type.caption, link]}>Send a new code</Text>
          </Tap>
        )}
      </View>
      {back}
    </>
  );
}
