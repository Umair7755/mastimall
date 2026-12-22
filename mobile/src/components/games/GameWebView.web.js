import { createElement } from "react";
import { View } from "react-native";
import { SITE_URL } from "../../lib/api";

/** Web preview: the game page in a frame (sign-in cookies stay with the website there). */
export function GameWebView({ slug }) {
  return (
    <View style={{ flex: 1, backgroundColor: "#1e1b4b" }}>
      {createElement("iframe", {
        src: `${SITE_URL}/play/${slug}`,
        title: "Game",
        allow: "autoplay; fullscreen",
        style: { border: 0, position: "absolute", inset: 0, width: "100%", height: "100%", background: "#f8f7ff" },
      })}
    </View>
  );
}
