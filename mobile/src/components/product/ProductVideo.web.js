import { createElement } from "react";
import { View } from "react-native";

export function ProductVideo({ url, poster, style }) {
  return (
    <View style={[{ overflow: "hidden", backgroundColor: "#000" }, style]}>
      {createElement("video", {
        key: url,
        src: url,
        poster: poster || undefined,
        controls: true,
        playsInline: true,
        autoPlay: true,
        muted: true,
        loop: true,
        style: { width: "100%", height: "100%", objectFit: "contain", background: "#000" },
      })}
    </View>
  );
}
