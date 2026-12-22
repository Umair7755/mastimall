import { View } from "react-native";
import { WebView } from "react-native-webview";

function html(url, poster) {
  const safe = (value) => String(value || "").replace(/"/g, "&quot;");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#000}video{width:100%;height:100%;object-fit:contain;background:#000}</style></head>
<body><video src="${safe(url)}" ${poster ? `poster="${safe(poster)}"` : ""} controls playsinline autoplay muted loop preload="auto"></video></body></html>`;
}

/** Product video (muted autoplay with controls), like the website's video under the price. */
export function ProductVideo({ url, poster, style }) {
  return (
    <View style={[{ overflow: "hidden", backgroundColor: "#000" }, style]}>
      <WebView
        originWhitelist={["*"]}
        source={{ html: html(url, poster) }}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsFullscreenVideo
        scrollEnabled={false}
        style={{ flex: 1, backgroundColor: "#000" }}
      />
    </View>
  );
}
