import { useMemo, useRef } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { SITE_URL } from "../../lib/api";
import { PROGRESS_KEY } from "./rules";

/** Hide the website's own header, footer, banners and help bubble: the app draws its own header. */
const CHROME_CSS = `
  header, footer, .help-chat-dock, #credential_picker_container, #g_id_onload { display: none !important; }
  .mobile-chrome-pad { padding-bottom: 12px !important; }
  html, body { background: #f8f7ff !important; overscroll-behavior: none; }
  * { -webkit-tap-highlight-color: transparent; }
`;

function bootScript({ token, progress }) {
  const cookie = token
    ? `mall_token=${encodeURIComponent(token)}; path=/; max-age=2592000; samesite=lax${SITE_URL.startsWith("https") ? "; secure" : ""}`
    : "mall_token=; path=/; max-age=0";
  return `
    (function () {
      try { document.cookie = ${JSON.stringify(cookie)}; } catch (e) {}
      try {
        var saved = JSON.parse(localStorage.getItem(${JSON.stringify(PROGRESS_KEY)}) || "{}") || {};
        var fromApp = ${JSON.stringify(progress || {})};
        Object.keys(fromApp).forEach(function (k) { saved[k] = Math.max(saved[k] || 0, fromApp[k] || 0); });
        localStorage.setItem(${JSON.stringify(PROGRESS_KEY)}, JSON.stringify(saved));
      } catch (e) {}
      function addStyle() {
        if (document.getElementById("mm-app-style")) return;
        var style = document.createElement("style");
        style.id = "mm-app-style";
        style.textContent = ${JSON.stringify(CHROME_CSS)};
        (document.head || document.documentElement).appendChild(style);
      }
      addStyle();
      function tidy() {
        addStyle();
        var main = document.getElementById("content");
        if (!main) return;
        var node = main.previousElementSibling;
        while (node) { node.style.display = "none"; node = node.previousElementSibling; }
      }
      function report() {
        try {
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(
            JSON.stringify({ type: "progress", value: JSON.parse(localStorage.getItem(${JSON.stringify(PROGRESS_KEY)}) || "{}") })
          );
        } catch (e) {}
      }
      document.addEventListener("DOMContentLoaded", tidy);
      window.addEventListener("load", tidy);
      window.addEventListener("mastimall:game-progress", report);
      var ticks = 0;
      var timer = setInterval(function () { tidy(); ticks += 1; if (ticks > 20) clearInterval(timer); }, 250);
      setInterval(report, 4000);
    })();
    true;
  `;
}

/** The website's game page in a web view, signed in as the app's customer so coins land on the same account. */
export function GameWebView({ slug, token, progress, onProgress, onLeave }) {
  const ref = useRef(null);
  const uri = `${SITE_URL}/play/${slug}`;
  // Built once per game/customer so the page does not reload when progress changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const script = useMemo(() => bootScript({ token, progress }), [slug, token]);
  const origin = SITE_URL.replace(/\/$/, "");

  return (
    <WebView
      ref={ref}
      key={`${slug}-${token ? "in" : "out"}`}
      source={{ uri }}
      style={styles.web}
      containerStyle={styles.web}
      injectedJavaScriptBeforeContentLoaded={script}
      sharedCookiesEnabled
      thirdPartyCookiesEnabled
      domStorageEnabled
      javaScriptEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      bounces={false}
      overScrollMode="never"
      setSupportMultipleWindows={false}
      allowsBackForwardNavigationGestures={false}
      startInLoadingState
      renderLoading={() => (
        <View style={[StyleSheet.absoluteFill, styles.loading]}>
          <ActivityIndicator color="#a5b4fc" size="large" />
        </View>
      )}
      onMessage={(event) => {
        try {
          const data = JSON.parse(event.nativeEvent.data);
          if (data?.type === "progress") onProgress?.(data.value);
        } catch {
          // Not ours.
        }
      }}
      onShouldStartLoadWithRequest={(request) => {
        const url = String(request.url || "");
        if (request.isTopFrame === false) return true;
        if (!url.startsWith(origin)) return url.startsWith("about:") || url.startsWith("data:") || url.startsWith("blob:");
        const path = url.slice(origin.length).split("#")[0] || "/";
        if (path.startsWith(`/play/${slug}`)) return true;
        onLeave?.(path);
        return false;
      }}
    />
  );
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: "#1e1b4b" },
  loading: { alignItems: "center", justifyContent: "center", backgroundColor: "#1e1b4b" },
});
