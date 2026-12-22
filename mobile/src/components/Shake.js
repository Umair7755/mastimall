import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform } from "react-native";

const native = Platform.OS !== "web";
// The website's buy-shake keyframes: x offset and scale at 0, 15, 30, 45, 60, 75, 100%.
const X = [0, -8, 8, -6, 6, -3, 0];
const S = [1, 0.96, 1.04, 0.98, 1.03, 1, 1];
const STEPS = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1];

/**
 * Wraps a button and gives it the website's little "buy me" shake: every few seconds while idle,
 * and on demand through the ref (`shake()`). Stays still when the phone asks for reduced motion.
 */
export const Shake = forwardRef(function Shake({ every = 3800, style, children }, ref) {
  const t = useState(() => new Animated.Value(0))[0];
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => setReduced(Boolean(v))).catch(() => {});
  }, []);

  const once = () => Animated.timing(t, { toValue: 1, duration: 550, easing: Easing.inOut(Easing.quad), useNativeDriver: native });

  useImperativeHandle(ref, () => ({
    shake() {
      if (reduced) return;
      t.setValue(0);
      once().start();
    },
  }));

  useEffect(() => {
    if (reduced || !every) return undefined;
    const loop = Animated.loop(Animated.sequence([Animated.delay(every), once(), Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: native })]));
    loop.start();
    return () => loop.stop();
    // `once` only builds an animation of `t`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [every, reduced, t]);

  const translateX = t.interpolate({ inputRange: STEPS, outputRange: X });
  const scale = t.interpolate({ inputRange: STEPS, outputRange: S });
  return <Animated.View style={[style, { transform: [{ translateX }, { scale }] }]}>{children}</Animated.View>;
});
