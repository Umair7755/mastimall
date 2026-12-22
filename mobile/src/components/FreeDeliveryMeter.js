import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { I } from "./icons";
import { useTheme } from "../theme/ThemeProvider";
import { type } from "../theme/tokens";
import { formatPkr } from "../lib/format";

const native = Platform.OS !== "web";
const CAR_W = 52;
const CAR_H = 32;

/** The website's toy car, side view, facing right. */
function Wheel({ cx, spin }) {
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  return (
    <Animated.View style={[styles.wheel, { left: (cx - 6.4) * (CAR_W / 64), transform: [{ rotate }] }]}>
      <Svg width={12.8 * (CAR_W / 64)} height={12.8 * (CAR_W / 64)} viewBox="0 0 12.8 12.8">
        <Circle cx="6.4" cy="6.4" r="6.4" fill="#0f172a" />
        <Circle cx="6.4" cy="6.4" r="2.6" fill="#e2e8f0" />
        <Path d="M6.4 1v10.8M1 6.4h10.8" stroke="#64748b" strokeWidth="1.1" />
      </Svg>
    </Animated.View>
  );
}

function ToyCar({ spin }) {
  return (
    <View style={{ width: CAR_W, height: CAR_H }}>
      <Svg width={CAR_W} height={CAR_H} viewBox="0 0 64 40">
        <Path d="M6 27c0-5 2.5-8 7-9l7-7.5c1.6-1.7 3.4-2.5 5.8-2.5h11.6c2.6 0 4.6 1 6.2 3l5.4 6.5 6.4 1.6c3 .8 4.6 2.8 4.6 5.6V30a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#4f46e5" />
        <Path d="M8 24.5h52" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" />
        <Path d="M21.5 17.5 26 12.6c.7-.7 1.5-1 2.4-1H33v5.9z" fill="#dff3ff" />
        <Path d="M35.5 11.6h3c1 0 1.9.4 2.5 1.2l3.6 4.7h-9.1z" fill="#dff3ff" />
        <Circle cx="58.6" cy="21.4" r="1.9" fill="#fde68a" />
        <Rect x="5.6" y="19.6" width="2.6" height="3.6" rx="1.2" fill="#fb7185" />
        <Rect x="2" y="28.2" width="6" height="2.4" rx="1.2" fill="#475569" />
        <G />
      </Svg>
      <Wheel cx={18} spin={spin} />
      <Wheel cx={48} spin={spin} />
    </View>
  );
}

/** Three exhaust puffs: lazy while parked, quick while driving. */
function Puff({ delay, driving }) {
  const t = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const duration = driving ? 550 : 1200;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay * (driving ? 180 : 400)),
        Animated.timing(t, { toValue: 1, duration, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: native }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [t, delay, driving]);
  const reach = driving ? -30 : -18;
  return (
    <Animated.View
      style={[
        styles.puff,
        {
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, reach] }) },
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, driving ? -8 : -10] }) },
            { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.5, driving ? 2.1 : 1.6] }) },
          ],
        },
      ]}
    />
  );
}

/**
 * Free-delivery progress like the website: a toy car drives along the road as the cart grows.
 * `subtotal` and `freeAt` should come from the server quote / admin settings.
 */
export function FreeDeliveryMeter({ subtotal = 0, freeAt = 0 }) {
  const { c, isDark } = useTheme();
  const [width, setWidth] = useState(0);
  const [driving, setDriving] = useState(false);
  const [bump, setBump] = useState(null);
  const [reduced, setReduced] = useState(false);
  const seen = useRef(subtotal);
  const pos = useState(() => new Animated.Value(0))[0];
  const spin = useState(() => new Animated.Value(0))[0];
  const hop = useState(() => new Animated.Value(0))[0];
  const stripes = useState(() => new Animated.Value(0))[0];

  const pct = freeAt > 0 ? Math.max(0, Math.min(1, subtotal / freeAt)) : 0;
  const remaining = Math.max(0, freeAt - subtotal);
  const done = freeAt > 0 && remaining === 0;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => setReduced(Boolean(v))).catch(() => {});
  }, []);

  // Cart total changed: drive to the new spot, and show "+Rs 500" for a moment when it grew.
  useEffect(() => {
    const before = seen.current;
    seen.current = subtotal;
    if (subtotal > before && before > 0) setBump({ added: subtotal - before, key: subtotal });
    if (reduced) {
      pos.setValue(pct);
      return undefined;
    }
    setDriving(true);
    const anim = Animated.spring(pos, { toValue: pct, useNativeDriver: false, stiffness: 55, damping: 16, mass: 1 });
    anim.start(() => setDriving(false));
    return () => anim.stop();
  }, [pct, subtotal, pos, reduced]);

  useEffect(() => {
    if (!bump) return undefined;
    const timer = setTimeout(() => setBump(null), 3200);
    return () => clearTimeout(timer);
  }, [bump]);

  // Wheels spin, the car hops and the road stripes slide while driving.
  useEffect(() => {
    if (!driving || reduced) {
      spin.stopAnimation();
      hop.stopAnimation();
      stripes.stopAnimation();
      hop.setValue(0);
      return undefined;
    }
    const loops = [
      Animated.loop(Animated.timing(spin, { toValue: 1, duration: 450, easing: Easing.linear, useNativeDriver: native })),
      Animated.loop(
        Animated.sequence([
          Animated.timing(hop, { toValue: 1, duration: 125, useNativeDriver: native }),
          Animated.timing(hop, { toValue: 0, duration: 125, useNativeDriver: native }),
        ])
      ),
      Animated.loop(Animated.timing(stripes, { toValue: 1, duration: 500, easing: Easing.linear, useNativeDriver: native })),
    ];
    spin.setValue(0);
    stripes.setValue(0);
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [driving, reduced, spin, hop, stripes]);

  if (!(freeAt > 0)) return null;

  const left = pos.interpolate({ inputRange: [0, 1], outputRange: [0, width] });
  const fill = pos.interpolate({ inputRange: [0, 1], outputRange: [0, width] });

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: done ? (isDark ? "#14532d" : "#a7f3d0") : c.line },
      ]}
    >
      {done ? (
        <LinearGradient
          colors={isDark ? ["#0e2e25", c.surface] : ["#ecfdf5", "#ffffff"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.7, y: 0.4 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 18 }]}
        />
      ) : null}
      <View style={styles.head}>
        <View style={[styles.headIcon, { backgroundColor: done ? c.successSoft : c.brandSoft }]}>
          {done ? <I.confetti size={17} color={c.success} weight="duotone" /> : <I.truck size={17} color={c.brand} weight="duotone" />}
        </View>
        <Text style={[type.label, { flex: 1, fontSize: 13.5, lineHeight: 19, color: c.ink }]}>
          {done ? (
            <>
              <Text style={{ color: c.success }}>FREE delivery</Text> unlocked on this order
            </>
          ) : subtotal <= 0 ? (
            <>
              Add <Text style={{ color: c.brand }}>{formatPkr(freeAt)}</Text> of toys and delivery is <Text style={{ color: c.success }}>FREE</Text>
            </>
          ) : (
            <>
              {bump ? "Cart updated · " : "Only "}
              <Text style={{ color: c.brand }}>{formatPkr(remaining)}</Text> {bump ? "more for" : "away from"}{" "}
              <Text style={{ color: c.success }}>FREE delivery</Text>
            </>
          )}
        </Text>
      </View>

      {/* Road: padding leaves room for the car at the start and the flag at the end. */}
      <View style={styles.roadWrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={[styles.road, { backgroundColor: isDark ? "#232a52" : "#eceaf6" }]}>
          <View style={[styles.lane, { borderColor: isDark ? "#3a4170" : "#c7c4da" }]} />
          <Animated.View style={[styles.fill, { width: fill }]}>
            <LinearGradient
              colors={done ? ["#34d399", "#10b981"] : ["#6366f1", "#8b5cf6", "#ec4899"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
            <Animated.View
              style={[styles.stripes, { transform: [{ translateX: stripes.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }] }]}
            >
              {Array.from({ length: 40 }).map((_, i) => (
                <View key={i} style={styles.stripe} />
              ))}
            </Animated.View>
          </Animated.View>
        </View>

        <View style={[styles.flag, { backgroundColor: done ? "#10b981" : "#fbbf24", borderColor: c.surface }]}>
          <I.gift size={14} color={done ? "#fff" : "#0f172a"} weight="fill" />
        </View>

        {width ? (
          <Animated.View style={[styles.car, { left, transform: [{ translateX: -CAR_W * 0.78 }] }]}>
            <Animated.View style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] }) }] }}>
              <View style={styles.smoke} pointerEvents="none">
                {[0, 1, 2].map((i) => (
                  <Puff key={`${i}-${driving}`} delay={i} driving={driving} />
                ))}
              </View>
              <ToyCar spin={spin} />
            </Animated.View>
            {bump ? (
              <View style={[styles.bump, { backgroundColor: isDark ? "#f2f3fb" : "#0f172a" }]}>
                <Text style={[type.badge, { color: isDark ? "#4f46e5" : "#fbbf24" }]}>+{formatPkr(bump.added)}</Text>
              </View>
            ) : null}
          </Animated.View>
        ) : null}
      </View>

      <View style={styles.foot}>
        <Text style={[type.caption, { color: c.muted }]}>
          Cart <Text style={{ color: c.ink, fontFamily: "Nunito_700Bold" }}>{formatPkr(subtotal)}</Text>
        </Text>
        <Text style={[type.caption, { color: c.muted }]}>
          Free delivery at <Text style={{ color: c.ink, fontFamily: "Nunito_700Bold" }}>{formatPkr(freeAt)}</Text>
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: 14, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  headIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  roadWrap: { height: 46, marginTop: 10, marginLeft: 40, marginRight: 14 },
  road: { position: "absolute", left: 0, right: 0, bottom: 7, height: 12, borderRadius: 6, overflow: "hidden" },
  lane: { position: "absolute", left: 8, right: 8, top: 5.5, borderTopWidth: 1, borderStyle: "dashed" },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 6, overflow: "hidden" },
  stripes: { position: "absolute", top: -6, bottom: -6, left: 0, flexDirection: "row", gap: 10 },
  stripe: { width: 6, height: 26, backgroundColor: "rgba(255,255,255,0.22)", transform: [{ rotate: "-45deg" }] },
  flag: {
    position: "absolute",
    right: -14,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  car: { position: "absolute", bottom: 11, width: CAR_W, height: CAR_H },
  wheel: { position: "absolute", top: (31 - 6.4) * (CAR_H / 40) },
  smoke: { position: "absolute", left: 1, bottom: 5 },
  puff: { position: "absolute", width: 9, height: 9, borderRadius: 5, backgroundColor: "#cbd5e1" },
  bump: { position: "absolute", top: -20, alignSelf: "center", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  foot: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
});
