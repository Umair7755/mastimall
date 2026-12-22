import { useEffect, useState } from "react";
import { Animated, Platform, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

/** Gold "Rs" coin, like the website's Play & Earn coin. */
export function Coin({ size = 36 }) {
  return (
    <View style={[styles.shadow, { width: size, height: size, borderRadius: size / 2, paddingBottom: Math.max(2, size * 0.08) }]}>
      <LinearGradient
        colors={["#fde68a", "#fcd34d", "#f59e0b"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.face, { borderRadius: size / 2, borderWidth: Math.max(1.5, size * 0.05) }]}
      >
        <Text style={{ fontFamily: "Fredoka_700Bold", fontSize: size * 0.34, color: "#78350f" }}>Rs</Text>
      </LinearGradient>
    </View>
  );
}

/** Gentle up-and-down float for decorations. */
export function Floaty({ children, delay = 0, distance = 8, duration = 1600, style }) {
  const value = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(value, { toValue: 1, duration, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(value, { toValue: 0, duration, useNativeDriver: Platform.OS !== "web" }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [value, delay, duration]);
  const translateY = value.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] });
  return <Animated.View style={[style, { transform: [{ translateY }] }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  shadow: { backgroundColor: "#b45309" },
  face: { flex: 1, alignItems: "center", justifyContent: "center", borderColor: "#fef3c7" },
});
