import { useEffect, useRef, useState } from "react";
import { Animated, Easing, FlatList, Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ArrowRight, Sparkle } from "lucide-react-native";
import { useTheme } from "../theme/ThemeProvider";
import { assetUrl } from "../lib/api";
import { appHrefFromSite } from "../lib/format";
import { Skeleton, Tap } from "./ui";

const SLIDE_MS = 6500;

/** The admin's banner colours, the same as the website (Admin → Home banners). */
const TONES = {
  night: { rgb: [15, 23, 42], colors: ["#0f172a", "#1e3a8a", "#4f46e5"] },
  brand: { rgb: [49, 46, 129], colors: ["#312e81", "#4f46e5", "#9333ea"] },
  berry: { rgb: [112, 26, 69], colors: ["#701a45", "#be185d", "#ea580c"] },
  forest: { rgb: [19, 78, 74], colors: ["#134e4a", "#0f766e", "#0d9488"] },
};

const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a})`;

function Slide({ slide, width, height }) {
  const { fonts } = useTheme();
  const tone = TONES[slide.tone] || TONES.night;
  const image = assetUrl(slide.mobileImage || slide.image);
  const longTitle = `${slide.title || ""}${slide.highlight || ""}`.length > 48;
  const open = () => router.push(appHrefFromSite(slide.ctaHref));

  return (
    <Tap scaleTo={0.99} haptic={false} onPress={open} style={{ width, height }}>
      <LinearGradient colors={tone.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} /> : null}

      {slide.imageOnly ? null : (
        <>
          {image ? (
            <LinearGradient
              colors={[rgba(tone.rgb, 0.97), rgba(tone.rgb, 0.97), rgba(tone.rgb, 0.84), rgba(tone.rgb, 0)]}
              locations={[0, 0.15, 0.48, 0.78]}
              start={{ x: 0, y: 1 }}
              end={{ x: 0, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View style={styles.copy}>
            {slide.badge ? (
              <View style={styles.badge}>
                <View style={styles.badgeDot} />
                <Text style={[styles.badgeText, { fontFamily: fonts.bodyHeavy }]}>{String(slide.badge).toUpperCase()}</Text>
              </View>
            ) : null}
            <Text style={[styles.title, { fontFamily: fonts.display }, longTitle ? styles.titleLong : null]}>
              {slide.title}
              {slide.highlight ? <Text style={{ color: "#fbbf24" }}>{`\n${slide.highlight}`}</Text> : null}
            </Text>
            {slide.text ? (
              <Text numberOfLines={3} style={[styles.text, { fontFamily: fonts.bodySemi }]}>
                {slide.text}
              </Text>
            ) : null}
            {slide.ctaLabel ? (
              <Tap onPress={open} haptic="medium" style={styles.ctaWrap}>
                <View style={styles.cta}>
                  <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: "#0f172a" }}>{slide.ctaLabel}</Text>
                  <ArrowRight size={18} color="#0f172a" strokeWidth={2.5} />
                </View>
              </Tap>
            ) : null}
            {slide.points?.length ? (
              <View style={styles.points}>
                {slide.points.slice(0, 3).map((point) => (
                  <View key={point} style={styles.point}>
                    <Sparkle size={12} color="#fbbf24" fill="#fbbf24" />
                    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: "#fff" }}>{point}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </>
      )}
    </Tap>
  );
}

/** Home banners, laid out like the website: one big card, swipe or wait for the next. */
export function HeroCarousel({ slides, loading }) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const width = Math.min(screenWidth, 560) - 32;
  const height = Math.round(Math.min(520, Math.max(420, screenHeight * 0.6)));
  const list = useRef(null);
  const [index, setIndex] = useState(0);
  const progress = useState(() => new Animated.Value(0))[0];
  const count = slides?.length || 0;

  // Auto-advance, with a yellow progress line along the bottom like the website.
  useEffect(() => {
    if (count < 2) return undefined;
    progress.setValue(0);
    const run = Animated.timing(progress, { toValue: 1, duration: SLIDE_MS, easing: Easing.linear, useNativeDriver: false });
    run.start(({ finished }) => {
      if (!finished) return;
      const next = (index + 1) % count;
      list.current?.scrollToOffset({ offset: next * width, animated: true });
      setIndex(next);
    });
    return () => run.stop();
  }, [index, count, width, progress]);

  if (loading) return <Skeleton style={{ marginHorizontal: 16, height, borderRadius: 22 }} />;
  if (!count) return null;

  return (
    <View style={[styles.frame, { width, height }, Platform.OS === "web" ? { boxShadow: "0 10px 30px rgba(15,23,42,0.18)" } : styles.frameShadow]}>
      <FlatList
        ref={list}
        data={slides}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width);
          if (next !== index) setIndex(next);
        }}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item }) => <Slide slide={item} width={width} height={height} />}
      />
      {count > 1 ? (
        <>
          <View style={styles.dots} pointerEvents="none">
            {slides.map((slide, i) => (
              <View key={slide.id} style={[styles.dot, i === index ? styles.dotOn : null]} />
            ))}
          </View>
          <Animated.View
            pointerEvents="none"
            style={[styles.progress, { width: progress.interpolate({ inputRange: [0, 1], outputRange: [0, width] }) }]}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: "center", borderRadius: 22, overflow: "hidden", backgroundColor: "#312e81" },
  frameShadow: { shadowColor: "#0f172a", shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  copy: { position: "absolute", left: 20, right: 20, bottom: 40, alignItems: "center" },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.6)",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#fbbf24" },
  badgeText: { color: "#fbbf24", fontSize: 11.5, letterSpacing: 0.6 },
  title: { marginTop: 10, color: "#fff", fontSize: 31, lineHeight: 34, textAlign: "center" },
  titleLong: { fontSize: 24, lineHeight: 27 },
  text: { marginTop: 8, color: "rgba(255,255,255,0.9)", fontSize: 14.5, lineHeight: 21, textAlign: "center", maxWidth: 340 },
  ctaWrap: { marginTop: 14 },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: "#fbbf24",
    borderBottomWidth: 3,
    borderBottomColor: "#c9860a",
  },
  points: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 16, rowGap: 4, marginTop: 12 },
  point: { flexDirection: "row", alignItems: "center", gap: 6 },
  dots: { position: "absolute", bottom: 14, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.75)" },
  dotOn: { width: 26, backgroundColor: "#fbbf24" },
  progress: { position: "absolute", left: 0, bottom: 0, height: 4, backgroundColor: "#fbbf24" },
});
