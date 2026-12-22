import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";
import { RING_COLORS, RING_COLORS_DARK, bubbleColor } from "../theme/tokens";
import { assetUrl } from "../lib/api";
import { Skeleton, Tap } from "./ui";

const SIZE = 76;
// Dashes as on the website: 2.6% dash, 2.4% gap of the circle.
const CIRCUMFERENCE = 2 * Math.PI * 48;
const DASH = `${(CIRCUMFERENCE * 0.026).toFixed(2)} ${(CIRCUMFERENCE * 0.024).toFixed(2)}`;
const DEPARTMENT_ORDER = ["toys", "decor"];

/** "Big Savings Corner (Deals & Offers)" → "Big Savings Corner". */
function shortName(name) {
  return String(name || "").replace(/\s*\([^)]*\)\s*$/, "") || name;
}

function isPicture(url) {
  return Boolean(url) && !/\.svg(\?|$)/i.test(String(url));
}

function Bubble({ cat, index, ring }) {
  const { c, fonts } = useTheme();
  const beat = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    // Each circle beats a little after the one before it, so the row ripples.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay((index % 12) * 220),
        Animated.timing(beat, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(beat, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        Animated.delay(2600 - (index % 12) * 220 > 0 ? 2600 - (index % 12) * 220 : 400),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [beat, index]);
  const scale = beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const image = assetUrl(cat.image);

  return (
    <Tap onPress={() => router.push(`/products?department=${cat.department}&category=${cat.slug}`)} style={styles.item}>
      <View style={{ width: SIZE, height: SIZE }}>
        <Svg width={SIZE} height={SIZE} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
          <Circle cx="50" cy="50" r="48" fill="none" stroke={ring} strokeWidth="2.6" strokeLinecap="round" strokeDasharray={DASH} />
        </Svg>
        <Animated.View style={[styles.bubble, { backgroundColor: bubbleColor(cat.color || "#EEF0FF", c), transform: [{ scale }] }]}>
          {isPicture(image) ? (
            <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : image && !cat.emoji ? (
            <Image source={{ uri: image }} style={{ width: "70%", height: "70%" }} contentFit="contain" />
          ) : (
            <Text style={{ fontSize: 28 }}>{cat.emoji || shortName(cat.name).slice(0, 1)}</Text>
          )}
        </Animated.View>
      </View>
      <Text numberOfLines={2} style={{ fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 15, color: c.ink, textAlign: "center" }}>
        {shortName(cat.name)}
      </Text>
    </Tap>
  );
}

/** Round category pictures with dashed coloured rings, the same as the website's home strip. */
export function CategoryRail({ departments, loading }) {
  const { isDark } = useTheme();
  const rings = isDark ? RING_COLORS_DARK : RING_COLORS;
  const items = useMemo(() => {
    return [...(departments || [])]
      .filter((d) => d.active !== false)
      .sort((a, b) => {
        const rank = (slug) => (DEPARTMENT_ORDER.includes(slug) ? DEPARTMENT_ORDER.indexOf(slug) : 9);
        return rank(a.slug) - rank(b.slug);
      })
      .flatMap((d) =>
        (d.categories || []).filter((cat) => cat.active !== false && !cat.parentId).map((cat) => ({ ...cat, department: d.slug }))
      )
      .slice(0, 30);
  }, [departments]);

  if (loading) {
    return (
      <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 16 }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2 }} />
        ))}
      </View>
    );
  }
  if (!items.length) return null;
  return <GlidingStrip items={items} rings={rings} />;
}

/** Pixels per second; the row glides to the right like the website. */
const SPEED = 34;
/** After a swipe, wait this long before gliding again. */
const RESUME_AFTER_MS = 1800;
const STEP = 88 + 6;

/** Two copies of the row side by side, so the glide can loop for ever without a jump. */
function GlidingStrip({ items, rings }) {
  const { width: screen } = useWindowDimensions();
  const list = useRef(null);
  const offset = useRef(0);
  const paused = useRef(false);
  const timer = useRef(null);
  const [reduced, setReduced] = useState(false);
  const setWidth = items.length * STEP;
  const glide = !reduced && setWidth > screen;
  const shown = glide ? [...items, ...items] : items;

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((value) => alive && setReduced(Boolean(value))).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!glide) return undefined;
    offset.current = setWidth;
    list.current?.scrollTo({ x: setWidth, animated: false });
    let frame;
    let last = null;
    const step = (now) => {
      if (last !== null && !paused.current) {
        const dt = Math.min(0.05, (now - last) / 1000);
        let x = offset.current - SPEED * dt;
        if (x <= 0) x += setWidth;
        offset.current = x;
        list.current?.scrollTo({ x, animated: false });
      }
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer.current);
    };
  }, [glide, setWidth]);

  function hold() {
    paused.current = true;
    clearTimeout(timer.current);
  }

  function release() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      // Keep the position inside the first copy so the loop never reaches an edge.
      let x = offset.current;
      while (x >= setWidth) x -= setWidth;
      if (x <= 0) x += setWidth;
      offset.current = x;
      list.current?.scrollTo({ x, animated: false });
      paused.current = false;
    }, RESUME_AFTER_MS);
  }

  return (
    <ScrollView
      ref={list}
      horizontal
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={(event) => {
        if (paused.current) offset.current = event.nativeEvent.contentOffset.x;
      }}
      onTouchStart={hold}
      onScrollBeginDrag={hold}
      onTouchEnd={release}
      onScrollEndDrag={release}
      onMomentumScrollEnd={release}
      contentContainerStyle={{ paddingHorizontal: glide ? 0 : 14 }}
    >
      {shown.map((cat, i) => (
        <View key={`${i < items.length ? "a" : "b"}-${cat.id}`} style={{ marginRight: 6 }}>
          <Bubble cat={cat} index={i % items.length} ring={rings[(i % items.length) % rings.length]} />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  item: { width: 88, alignItems: "center", gap: 8 },
  bubble: {
    position: "absolute",
    top: SIZE * 0.07,
    left: SIZE * 0.07,
    width: SIZE * 0.86,
    height: SIZE * 0.86,
    borderRadius: SIZE * 0.43,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
});
