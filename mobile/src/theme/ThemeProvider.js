import { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fonts, palettes, radius, shadow } from "./tokens";

/** "system" follows the phone; "light" and "dark" are the customer's choice. Saved on the device. */
export const useThemePref = create(
  persist(
    (set) => ({
      mode: "system",
      setMode: (mode) => set({ mode }),
    }),
    { name: "mastimall-theme", storage: createJSONStorage(() => AsyncStorage) }
  )
);

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const mode = useThemePref((state) => state.mode);
  const scheme = mode === "system" ? (system === "dark" ? "dark" : "light") : mode;
  const value = useMemo(() => {
    const c = palettes[scheme];
    return { c, scheme, isDark: scheme === "dark", fonts, radius, shadow: (level) => shadow(c, level) };
  }, [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}

/** Build a StyleSheet from the theme once per theme change: const s = useStyles(makeStyles). */
export function useStyles(factory) {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
