import { useEffect, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { ChevronRight } from "lucide-react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AnimatedLogo } from "./AnimatedLogo";

export function tapFeedback(kind = "light") {
  if (Platform.OS === "web") return;
  try {
    if (kind === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(kind === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Haptics are a nice-to-have.
  }
}

const VARIANTS = {
  hero: { font: "display", size: 26, line: 31 },
  title: { font: "display", size: 18, line: 23 },
  heading: { font: "display", size: 16, line: 21 },
  subhead: { font: "bodyBold", size: 13.5, line: 18 },
  body: { font: "body", size: 14, line: 21 },
  bodyStrong: { font: "bodyBold", size: 14, line: 20 },
  small: { font: "bodySemi", size: 12.5, line: 17 },
  tiny: { font: "bodyBold", size: 11, line: 14 },
  price: { font: "bodyHeavy", size: 15, line: 20 },
};

/** Text in the brand fonts: <T v="title">, colour from the theme (`color="muted"` or a hex). */
export function T({ v = "body", color = "ink", style, children, ...props }) {
  const { c, fonts } = useTheme();
  const variant = VARIANTS[v] || VARIANTS.body;
  return (
    <Text
      {...props}
      style={[
        { fontFamily: fonts[variant.font], fontSize: variant.size, lineHeight: variant.line, color: c[color] || color },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

// Layout keys belong on the outer Pressable, so `flex: 1`, widths, margins and absolute positions work.
const OUTER_KEYS = new Set([
  "flex", "flexGrow", "flexShrink", "flexBasis", "alignSelf", "width", "maxWidth", "minWidth",
  "margin", "marginTop", "marginBottom", "marginLeft", "marginRight", "marginHorizontal", "marginVertical",
  "position", "top", "left", "right", "bottom", "zIndex",
]);

function splitStyle(style) {
  const flat = StyleSheet.flatten(style) || {};
  const outer = {};
  const inner = {};
  Object.entries(flat).forEach(([key, value]) => {
    if (OUTER_KEYS.has(key)) outer[key] = value;
    else inner[key] = value;
  });
  if (outer.width !== undefined || outer.flex !== undefined || outer.flexGrow !== undefined) inner.width = "100%";
  if (outer.flex !== undefined || outer.flexGrow !== undefined) inner.flexGrow = 1;
  return { outer, inner };
}

/** Pressable that gently shrinks when touched. */
export function Tap({ onPress, style, children, scaleTo = 0.96, haptic = "light", disabled, ...props }) {
  const scale = useState(() => new Animated.Value(1))[0];
  const { outer, inner } = splitStyle(style);
  const to = (value) =>
    Animated.spring(scale, { toValue: value, useNativeDriver: Platform.OS !== "web", speed: 40, bounciness: 6 }).start();
  return (
    <Pressable
      {...props}
      style={outer}
      disabled={disabled}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onPress={(event) => {
        if (haptic) tapFeedback(haptic);
        onPress?.(event);
      }}
    >
      <Animated.View style={[inner, { transform: [{ scale }] }, disabled ? { opacity: 0.5 } : null]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({ label, onPress, icon: Icon, variant = "primary", size = "lg", style, disabled }) {
  const { c, fonts, radius } = useTheme();
  const palette = {
    primary: { bg: c.ink, fg: c.canvas },
    brand: { bg: c.brand, fg: c.onBrand },
    sun: { bg: c.sun, fg: "#17171c" },
    ghost: { bg: "transparent", fg: c.ink, border: c.line },
    soft: { bg: c.sunken, fg: c.ink },
  }[variant];
  const height = size === "lg" ? 52 : size === "md" ? 44 : 36;
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      haptic="medium"
      style={[
        {
          height,
          borderRadius: size === "sm" ? 12 : radius.md + 2,
          backgroundColor: palette.bg,
          borderWidth: palette.border ? 1.5 : 0,
          borderColor: palette.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          paddingHorizontal: 20,
        },
        style,
      ]}
    >
      {Icon ? <Icon size={size === "sm" ? 15 : 18} color={palette.fg} strokeWidth={2.2} /> : null}
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: size === "sm" ? 13 : 15, color: palette.fg, letterSpacing: 0.1 }}>{label}</Text>
    </Tap>
  );
}

export function IconButton({ icon: Icon, onPress, badge, size = 42, tone = "surface", label, style, iconColor, fill }) {
  const { c, fonts, shadow } = useTheme();
  const bg = tone === "ink" ? c.ink : tone === "glass" ? "rgba(255,255,255,0.94)" : c.sunken;
  const fg = tone === "ink" ? c.canvas : tone === "glass" ? "#17171c" : c.ink;
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityRole="button"
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center" },
        tone === "surface" ? null : shadow(1),
        style,
      ]}
    >
      <Icon size={Math.round(size * 0.46)} color={iconColor || fg} fill={fill || "transparent"} strokeWidth={2} />
      {badge ? (
        <View
          style={{
            position: "absolute",
            top: -2,
            right: -2,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            paddingHorizontal: 4,
            backgroundColor: c.sale,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 2,
            borderColor: c.canvas,
          }}
        >
          <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 10, color: "#fff" }}>{badge}</Text>
        </View>
      ) : null}
    </Tap>
  );
}

export function Chip({ label, active, onPress, icon, style }) {
  const { c, fonts, radius } = useTheme();
  return (
    <Tap
      onPress={onPress}
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: 14,
          height: 34,
          borderRadius: radius.pill,
          backgroundColor: active ? c.ink : c.surface,
          borderWidth: 1,
          borderColor: active ? c.ink : c.line,
        },
        style,
      ]}
    >
      {icon ? <Text style={{ fontSize: 13 }}>{icon}</Text> : null}
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12.5, color: active ? c.canvas : c.inkSoft }}>{label}</Text>
    </Tap>
  );
}

export function Price({ product, size = "md" }) {
  const { c, fonts } = useTheme();
  const current = Number(product.currentPrice ?? product.price) || 0;
  const original = Number(product.price) || 0;
  const onSale = original > current;
  const big = size === "lg";
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", columnGap: 6, flexWrap: "wrap" }}>
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: big ? 26 : 15, letterSpacing: -0.2, color: onSale ? c.sale : c.ink }}>
        Rs {current.toLocaleString("en-PK")}
      </Text>
      {onSale ? (
        <Text
          style={{
            fontFamily: fonts.bodySemi,
            fontSize: big ? 15 : 11.5,
            color: c.muted,
            textDecorationLine: "line-through",
          }}
        >
          Rs {original.toLocaleString("en-PK")}
        </Text>
      ) : null}
    </View>
  );
}

/** Soft pulsing placeholder while content loads. */
export function Skeleton({ style }) {
  const { c } = useTheme();
  const pulse = useState(() => new Animated.Value(0.55))[0];
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(pulse, { toValue: 0.55, duration: 650, useNativeDriver: Platform.OS !== "web" }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[{ backgroundColor: c.shimmer, borderRadius: 14, opacity: pulse }, style]} />;
}

/** The website's animated navbar logo (still picture while it loads). */
export function Logo({ height = 40 }) {
  return <AnimatedLogo height={height} />;
}

/** Section title with an optional quiet "See all" link. */
export function SectionHeader({ title, subtitle, action, onAction, emoji }) {
  const { c, fonts } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <T v="title">
          {title}
          {emoji ? ` ${emoji}` : ""}
        </T>
        {subtitle ? (
          <T v="small" color="muted" style={{ marginTop: 1 }}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {action ? (
        <Tap onPress={onAction} haptic={false} style={styles.sectionAction} accessibilityRole="link">
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: c.brand }}>{action}</Text>
          <ChevronRight size={15} color={c.brand} strokeWidth={2.4} />
        </Tap>
      ) : null}
    </View>
  );
}

export function EmptyState({ emoji = "🧸", title, text, action, onAction }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: "center", paddingVertical: 56, paddingHorizontal: 36, gap: 6 }}>
      <View style={[styles.emptyBubble, { backgroundColor: c.sunken }]}>
        <Text style={{ fontSize: 44 }}>{emoji}</Text>
      </View>
      <T v="title" style={{ textAlign: "center" }}>
        {title}
      </T>
      {text ? (
        <T color="muted" style={{ textAlign: "center" }}>
          {text}
        </T>
      ) : null}
      {action ? <Button label={action} onPress={onAction} variant="brand" size="md" style={{ marginTop: 14, minWidth: 200 }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 20, marginBottom: 12, gap: 12 },
  sectionAction: { flexDirection: "row", alignItems: "center", gap: 1, paddingVertical: 4, paddingLeft: 8 },
  emptyBubble: { width: 96, height: 96, borderRadius: 48, alignItems: "center", justifyContent: "center", marginBottom: 10 },
});
