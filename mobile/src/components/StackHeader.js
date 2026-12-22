import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { iconFor } from "./icons";
import { IconButton, T } from "./ui";

// Phosphor icons (see components/icons.js), lucide-style props.
const ArrowLeft = iconFor("arrowLeft", "bold");

export function goBack(fallback = "/") {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

/** Top bar for stack screens: back button, title and an optional right side. */
export function StackHeader({ title, subtitle, right, tone, transparent, fallback = "/" }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }, transparent ? styles.absolute : null]}>
      <IconButton icon={ArrowLeft} label="Back" tone={tone} onPress={() => goBack(fallback)} />
      <View style={{ flex: 1, minWidth: 0 }}>
        {title ? (
          <T v="heading" numberOfLines={1} color={transparent ? "#ffffff" : "ink"}>
            {title}
          </T>
        ) : null}
        {subtitle ? (
          <T v="tiny" color={transparent ? "rgba(255,255,255,0.75)" : "muted"} numberOfLines={1}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {right || null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 10 },
  absolute: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 },
});
