import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { WebView } from "react-native-webview";
import { SITE_URL } from "../lib/api";
import { useTheme } from "../theme/ThemeProvider";
import { LOGO_RATIO, logoHtml } from "./logoHtml";

const LOGO_LIGHT = require("../../assets/logo.png");
const LOGO_DARK = require("../../assets/logo-dark.png");

/** Animated website logo in a see-through WebView; the still picture shows until it is ready or if offline. */
export function AnimatedLogo({ height = 40 }) {
  const { isDark } = useTheme();
  const [ready, setReady] = useState(false);
  const width = height * LOGO_RATIO;
  return (
    <View style={{ width, height }} pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel="Masti Mall">
      {!ready ? (
        <Image source={isDark ? LOGO_DARK : LOGO_LIGHT} style={StyleSheet.absoluteFill} contentFit="contain" />
      ) : null}
      <WebView
        key={isDark ? "dark" : "light"}
        source={{ html: logoHtml(isDark), baseUrl: SITE_URL }}
        originWhitelist={["*"]}
        style={[StyleSheet.absoluteFill, { backgroundColor: "transparent", opacity: ready ? 1 : 0 }]}
        containerStyle={{ backgroundColor: "transparent" }}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        javaScriptEnabled
        androidLayerType="hardware"
        onLoadEnd={() => setTimeout(() => setReady(true), 120)}
        onError={() => setReady(false)}
      />
    </View>
  );
}
