import { StyleSheet, Text, View } from "react-native";
import { Moon, Smartphone, Sun } from "lucide-react-native";
import { useTheme, useThemePref } from "../theme/ThemeProvider";
import { IconButton, Tap } from "./ui";

/** Round button on the home header: flips between light and dark. */
export function ThemeQuickToggle() {
  const { isDark } = useTheme();
  const setMode = useThemePref((state) => state.setMode);
  return (
    <IconButton
      icon={isDark ? Sun : Moon}
      label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onPress={() => setMode(isDark ? "light" : "dark")}
    />
  );
}

const OPTIONS = [
  { id: "system", label: "Auto", Icon: Smartphone },
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
];

/** Three-way switch for the Me screen: follow the phone, always light, or always dark. */
export function ThemeSegment() {
  const { c, fonts, radius } = useTheme();
  const mode = useThemePref((state) => state.mode);
  const setMode = useThemePref((state) => state.setMode);
  return (
    <View style={[styles.wrap, { backgroundColor: c.sunken, borderRadius: radius.pill }]}>
      {OPTIONS.map((option) => {
        const active = mode === option.id;
        return (
          <Tap
            key={option.id}
            onPress={() => setMode(option.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            style={[styles.option, { borderRadius: radius.pill, backgroundColor: active ? c.surface : "transparent" }, active ? styles.raised : null]}
          >
            <option.Icon size={15} color={active ? c.ink : c.muted} strokeWidth={2.4} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: active ? c.ink : c.muted }}>{option.label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", padding: 4, gap: 4 },
  option: { flex: 1, height: 38, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  raised: { shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
});
