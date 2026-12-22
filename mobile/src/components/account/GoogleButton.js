// "Continue with Google": Google's ID-token flow (expo-auth-session), then POST /auth/google like the website.
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import * as Google from "expo-auth-session/providers/google";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { Tap } from "../ui";
import { Notice } from "./kit";
import { signInWithGoogleToken } from "../../lib/account";

WebBrowser.maybeCompleteAuthSession();

const extra = Constants.expoConfig?.extra || {};
const IDS = {
  webClientId: extra.googleWebClientId || "",
  androidClientId: extra.googleAndroidClientId || "",
  iosClientId: extra.googleIosClientId || "",
};
const platformId = Platform.select({ android: IDS.androidClientId, ios: IDS.iosClientId, default: IDS.webClientId });
// Expo Go can't use the app's own Google client (Google rejects its exp:// return address).
const inExpoGo = Constants.executionEnvironment === "storeClient";

function GoogleLogo({ size = 18 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <Path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </Svg>
  );
}

function ButtonFace({ onPress, busy, disabled }) {
  const { c, radius } = useTheme();
  return (
    <Tap
      onPress={busy || disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      style={[styles.button, { borderRadius: radius.md, backgroundColor: c.scheme === "dark" ? "#ffffff" : c.surface, borderColor: c.scheme === "dark" ? "#ffffff" : c.line }]}
    >
      {busy ? <ActivityIndicator size="small" color="#3c4043" /> : <GoogleLogo />}
      <Text style={[type.button, { fontFamily: "Nunito_700Bold", color: c.scheme === "dark" ? "#1f1f1f" : c.ink }]}>Continue with Google</Text>
    </Tap>
  );
}

/** Live button: only rendered when this platform has a client id (the hook needs one). */
function LiveGoogleButton({ onSignedIn }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({ ...IDS, selectAccount: true });

  // The hook's response is final (on phones, after it swapped the code for tokens).
  // Cancel / error are handled where the prompt was opened.
  useEffect(() => {
    if (response?.type !== "success") return;
    const credential = response.params?.id_token || response.authentication?.idToken || "";
    let alive = true;
    Promise.resolve()
      .then(() => {
        if (!credential) throw new Error("Google sign-in failed. Please try again.");
        return signInWithGoogleToken(credential);
      })
      .then((customer) => alive && onSignedIn?.(customer))
      .catch((error) => alive && setProblem(error.message || "Google sign-in failed. Please try again."))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [response, onSignedIn]);

  return (
    <View style={{ gap: 8 }}>
      <ButtonFace
        busy={busy}
        disabled={!request}
        onPress={async () => {
          setProblem("");
          setBusy(true);
          try {
            const result = await promptAsync();
            if (result.type !== "success") setBusy(false);
            if (result.type === "error") setProblem("Google sign-in failed. Please try again.");
          } catch {
            setBusy(false);
            setProblem("Google sign-in failed. Please try again.");
          }
        }}
      />
      <Notice text={problem} />
    </View>
  );
}

export function GoogleButton({ onSignedIn }) {
  const [note, setNote] = useState("");
  if (platformId && !inExpoGo) return <LiveGoogleButton onSignedIn={onSignedIn} />;
  return (
    <View style={{ gap: 8 }}>
      <ButtonFace
        onPress={() =>
          setNote(
            inExpoGo
              ? "Google sign-in works in the installed Masti Mall app. Here, please sign in with your phone or email."
              : "Google sign-in is coming soon to the app. Please sign in with your phone or email for now."
          )
        }
      />
      <Notice text={note} kind="info" />
    </View>
  );
}

const styles = StyleSheet.create({
  button: { height: 50, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 16 },
});
