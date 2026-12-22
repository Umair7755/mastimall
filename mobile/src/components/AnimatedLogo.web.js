import { createElement, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useTheme } from "../theme/ThemeProvider";
import { LOGO_RATIO, logoHtml } from "./logoHtml";

const LOGO_LIGHT = require("../../assets/logo.png");
const LOGO_DARK = require("../../assets/logo-dark.png");

/** Web preview: the same animated logo in a see-through iframe. */
export function AnimatedLogo({ height = 40 }) {
  const { isDark } = useTheme();
  const [ready, setReady] = useState(false);
  const width = height * LOGO_RATIO;
  return (
    <View style={{ width, height }} pointerEvents="none" accessibilityRole="image" accessibilityLabel="Masti Mall">
      {!ready ? <Image source={isDark ? LOGO_DARK : LOGO_LIGHT} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}
      {createElement("iframe", {
        key: isDark ? "dark" : "light",
        srcDoc: logoHtml(isDark),
        title: "Masti Mall",
        tabIndex: -1,
        onLoad: () => setTimeout(() => setReady(true), 120),
        style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "transparent", opacity: ready ? 1 : 0, pointerEvents: "none" },
        allowtransparency: "true",
      })}
    </View>
  );
}
