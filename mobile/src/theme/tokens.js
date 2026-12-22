// Masti Mall design tokens: calm neutral surfaces, one indigo accent, warm sun highlights.
import { Platform } from "react-native";

const brand = {
  sun: "#fbbf24",
  sunDeep: "#f59e0b",
  coral: "#fb7185",
  coralDeep: "#e11d48",
  violet: "#7c3aed",
  pink: "#ec4899",
  success: "#16a34a",
  danger: "#dc2626",
};

export const palettes = {
  light: {
    ...brand,
    scheme: "light",
    canvas: "#faf9f7",
    surface: "#ffffff",
    surfaceAlt: "#f6f4f0",
    sunken: "#f1efea",
    ink: "#17171c",
    inkSoft: "#3f3f48",
    muted: "#7c7c87",
    line: "#ebe8e2",
    brand: "#5b4cf0",
    brandDark: "#3a2fb8",
    brandSoft: "#efedff",
    onBrand: "#ffffff",
    accentSoft: "#fff5d9",
    sale: "#e5484d",
    saleSoft: "#ffecec",
    successSoft: "#e3f7ea",
    tealSoft: "#e2f6f2",
    tabBar: "#ffffff",
    tabIdle: "#9a9aa5",
    overlay: "rgba(23, 23, 28, 0.45)",
    shimmer: "#efece6",
    heroText: "#ffffff",
    shadowColor: "#17171c",
  },
  dark: {
    ...brand,
    scheme: "dark",
    canvas: "#0b0d1c",
    surface: "#141831",
    surfaceAlt: "#181d3a",
    sunken: "#1d2244",
    ink: "#f2f3fb",
    inkSoft: "#c9cce6",
    muted: "#8e93b8",
    line: "#262c52",
    brand: "#9d90ff",
    brandDark: "#c3bbff",
    brandSoft: "#262259",
    onBrand: "#ffffff",
    accentSoft: "#2e2913",
    sale: "#ff6b7d",
    saleSoft: "#3b1631",
    successSoft: "#0e2e25",
    tealSoft: "#0e2b36",
    tabBar: "#11152b",
    tabIdle: "#7177a0",
    overlay: "rgba(5, 6, 16, 0.6)",
    shimmer: "#1b2042",
    heroText: "#ffffff",
    shadowColor: "#000000",
  },
};

export const fonts = {
  display: "Fredoka_600SemiBold",
  displayBold: "Fredoka_700Bold",
  displayMedium: "Fredoka_500Medium",
  body: "Nunito_500Medium",
  bodySemi: "Nunito_600SemiBold",
  bodyBold: "Nunito_700Bold",
  bodyHeavy: "Nunito_800ExtraBold",
};

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 };

/** Soft shadow that looks the same on iOS, Android and web; stronger in dark mode. */
export function shadow(c, level = 1) {
  const y = [0, 2, 6, 12][level] ?? 6;
  const blur = [0, 10, 20, 32][level] ?? 20;
  const base = c.scheme === "dark" ? 0.4 : 0.06;
  const opacity = level === 0 ? 0 : base * (level === 3 ? 2 : level === 2 ? 1.4 : 1);
  return Platform.select({
    android: { elevation: [0, 2, 5, 10][level] ?? 5 },
    web: { boxShadow: `0px ${y}px ${blur}px rgba(0, 0, 0, ${opacity})` },
    default: {
      shadowColor: c.shadowColor,
      shadowOffset: { width: 0, height: y },
      shadowOpacity: opacity,
      shadowRadius: blur / 2,
    },
  });
}

/** Category tile colours when the admin has not set one. */
export const tilePalette = ["#fde68a", "#c7d2fe", "#bbf7d0", "#fecdd3", "#bae6fd", "#ddd6fe", "#fed7aa"];

/** A soft version of a hex colour for tile backgrounds (works in both modes). */
export function tint(hex, c, amount) {
  const value = String(hex || "").replace("#", "");
  if (value.length !== 6) return c.sunken;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  const a = amount ?? (c.scheme === "dark" ? 0.16 : 0.22);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/** Ring colours for category circles, the same four as the website. */
export const RING_COLORS = ["#4f46e5", "#e11d48", "#d97706", "#0f766e"];
export const RING_COLORS_DARK = ["#9d90ff", "#ff6b7d", "#fbbf24", "#2dd4bf"];

/**
 * Solid pastel behind a category picture: the colour mixed 26% into white (like the website).
 * In dark mode the bubble stays a calm navy, and the coloured ring carries the colour.
 */
export function bubbleColor(hex, c) {
  if (c.scheme === "dark") return c.sunken;
  const value = String(hex || "").replace("#", "");
  if (value.length !== 6) return c.sunken;
  const mix = (i) => Math.round(parseInt(value.slice(i, i + 2), 16) * 0.26 + 255 * 0.74);
  return `rgb(${mix(0)}, ${mix(2)}, ${mix(4)})`;
}

/**
 * Type system: one job per style, so weights stay consistent across the app.
 * - Fredoka (rounded brand face) only for big moments: screen titles, section titles, banner and product titles.
 * - Nunito for everything you read or tap: card titles, prices, buttons, labels, body.
 * - Bold (800) only for prices, buttons and tiny badges; names and labels stay 700; reading text 500–600.
 */
export const type = {
  screenTitle: { fontFamily: "Fredoka_600SemiBold", fontSize: 26, lineHeight: 31 },
  sectionTitle: { fontFamily: "Fredoka_600SemiBold", fontSize: 18, lineHeight: 23 },
  productTitle: { fontFamily: "Fredoka_500Medium", fontSize: 21, lineHeight: 27 },
  cardTitle: { fontFamily: "Nunito_700Bold", fontSize: 13.5, lineHeight: 18 },
  price: { fontFamily: "Nunito_800ExtraBold", fontSize: 15, lineHeight: 20 },
  priceLg: { fontFamily: "Nunito_800ExtraBold", fontSize: 24, lineHeight: 30 },
  strike: { fontFamily: "Nunito_600SemiBold", fontSize: 12, textDecorationLine: "line-through" },
  button: { fontFamily: "Nunito_800ExtraBold", fontSize: 15, letterSpacing: 0.1 },
  buttonSm: { fontFamily: "Nunito_800ExtraBold", fontSize: 13 },
  label: { fontFamily: "Nunito_700Bold", fontSize: 12.5, lineHeight: 16 },
  body: { fontFamily: "Nunito_500Medium", fontSize: 14, lineHeight: 21 },
  caption: { fontFamily: "Nunito_600SemiBold", fontSize: 11.5, lineHeight: 15 },
  badge: { fontFamily: "Nunito_800ExtraBold", fontSize: 10.5, letterSpacing: 0.4 },
  tab: { fontFamily: "Nunito_700Bold", fontSize: 11 },
};
