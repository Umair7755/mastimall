import { useEffect, useState } from "react";
import { Animated, Easing, Linking, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { I } from "../icons";
import { Tap } from "../ui";
import { useTheme } from "../../theme/ThemeProvider";
import { appHrefFromSite } from "../../lib/format";

/**
 * The store's sale banner (Admin → Sale banner), as on the website's phone view: a strip across the very top
 * with the badge, the title moving across, and a small live countdown. Tapping anywhere opens the admin's link.
 */

function splitTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
    done: total <= 0,
  };
}

const pad = (n) => String(n).padStart(2, "0");
const GAP = 36;
const SPEED = 38; // points per second, close to the website's marquee

/** Admin may save a full https://mastimall.pk/... link or a site path; anything else opens in the browser. */
export function openBannerLink(href) {
  const value = String(href || "/sales").trim();
  const site = value.match(/^https?:\/\/(?:www\.)?mastimall\.pk(\/[^\s]*)?$/i);
  if (site) return router.push(appHrefFromSite(site[1] || "/"));
  if (/^https?:\/\//i.test(value)) return Linking.openURL(value);
  return router.push(appHrefFromSite(value.startsWith("/") ? value : `/${value}`));
}

/** Text that scrolls right-to-left forever (two copies, so the strip is never empty). */
function Marquee({ children }) {
  const [width, setWidth] = useState(0);
  const x = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (!width) return undefined;
    x.setValue(0);
    const loop = Animated.loop(
      Animated.timing(x, {
        toValue: -(width + GAP),
        duration: ((width + GAP) / SPEED) * 1000,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
      })
    );
    loop.start();
    return () => loop.stop();
  }, [width, x]);
  return (
    <View style={styles.marquee} pointerEvents="none">
      {/* A still horizontal scroll view lets the text keep its full width instead of wrapping. */}
      <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false}>
      <Animated.View style={{ flexDirection: "row", alignSelf: "flex-start", transform: [{ translateX: x }] }}>
        <View onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))} style={styles.copy}>
          {children}
        </View>
        <View style={{ width: GAP }} />
        <View style={styles.copy} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {children}
        </View>
      </Animated.View>
      </ScrollView>
    </View>
  );
}

function Cell({ value, label, fonts }) {
  return (
    <View style={{ alignItems: "center" }}>
      <View style={styles.cell}>
        <Text style={{ fontFamily: fonts.displayBold, fontSize: 11, lineHeight: 13, color: "#4c1d95" }}>{value}</Text>
      </View>
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 7, lineHeight: 9, color: "rgba(255,255,255,0.75)" }}>{label}</Text>
    </View>
  );
}

export function SaleBanner({ banner, topInset = 0 }) {
  const { fonts } = useTheme();
  const endsAt = banner?.endsAt ? new Date(banner.endsAt).getTime() : NaN;
  const deadline = Number.isNaN(endsAt) ? null : endsAt;
  const [left, setLeft] = useState(() => (deadline ? splitTime(deadline - Date.now()) : null));

  useEffect(() => {
    if (!deadline) return undefined;
    const tick = () => setLeft(splitTime(deadline - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadline]);

  if (!banner || banner.enabled === false) return null;
  const title = banner.title || "Store deals";
  const badge = String(banner.badge || "SALE").slice(0, 14);

  return (
    <Tap
      onPress={() => openBannerLink(banner.ctaHref)}
      scaleTo={1}
      haptic={false}
      accessibilityRole="link"
      accessibilityLabel={`${badge}. ${title}. ${banner.subtitle || ""}. ${banner.ctaLabel || "Shop deals"}`}
    >
      <LinearGradient
        colors={["#4c1d95", "#6d28d9", "#db2777", "#ea580c"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[styles.strip, { paddingTop: topInset + 6 }]}
      >
        <View style={styles.badge}>
          <Text numberOfLines={1} style={{ fontFamily: fonts.bodyHeavy, fontSize: 11, color: "#1e1b4b" }}>{badge}</Text>
        </View>
        <Marquee>
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 12.5, color: "#fff" }}>{title}</Text>
          {banner.subtitle ? (
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 11.5, color: "rgba(255,255,255,0.85)" }}>
              {"  ·  "}
              {banner.subtitle}
            </Text>
          ) : null}
        </Marquee>
        {left && !left.done ? (
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 2 }} accessibilityLabel="Sale countdown">
            <Cell value={pad(left.d)} label="D" fonts={fonts} />
            <Text style={styles.colon}>:</Text>
            <Cell value={pad(left.h)} label="H" fonts={fonts} />
            <Text style={styles.colon}>:</Text>
            <Cell value={pad(left.m)} label="M" fonts={fonts} />
            <Text style={styles.colon}>:</Text>
            <Cell value={pad(left.s)} label="S" fonts={fonts} />
          </View>
        ) : (
          <I.caretRight size={14} color="#fff" weight="bold" />
        )}
      </LinearGradient>
    </Tap>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingBottom: 7 },
  badge: { backgroundColor: "#fbbf24", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, maxWidth: 110 },
  marquee: { flex: 1, overflow: "hidden" },
  copy: { flexDirection: "row", alignItems: "center", flexShrink: 0 },
  cell: { minWidth: 22, paddingHorizontal: 2, paddingVertical: 2, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.95)", alignItems: "center" },
  colon: { color: "rgba(255,255,255,0.6)", fontSize: 10, marginTop: 2 },
});
