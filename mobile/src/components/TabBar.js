import { useEffect, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { I } from "./icons";
import { useTheme } from "../theme/ThemeProvider";
import { useCart, cartCount } from "../store/cart";
import { tapFeedback } from "./ui";

const TABS = {
  index: { label: "Home", Icon: I.home },
  shop: { label: "Shop", Icon: I.shop },
  cart: { label: "Cart", Icon: I.cart },
  account: { label: "Account", Icon: I.user },
};

const BAR = 64;
const INSET = 5;
/** Height the floating bar takes above the safe area (bar plus the gap under it). */
export const TAB_BAR_HEIGHT = BAR + 10;
/** Bottom padding for scrolling screens so the last item clears the bar. */
export const TAB_BAR_SPACE = TAB_BAR_HEIGHT + 22;

function TabItem({ route, focused, onPress, badge }) {
  const { c, fonts } = useTheme();
  const tab = TABS[route.name] || { label: route.name, Icon: I.home };
  const pop = useState(() => new Animated.Value(focused ? 1 : 0))[0];
  useEffect(() => {
    Animated.spring(pop, { toValue: focused ? 1 : 0, useNativeDriver: Platform.OS !== "web", speed: 20, bounciness: 10 }).start();
  }, [focused, pop]);
  const lift = pop.interpolate({ inputRange: [0, 1], outputRange: [0, -1] });
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const color = focused ? "#ffffff" : c.tabIdle;
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={tab.label} style={styles.item}>
      <Animated.View style={{ alignItems: "center", gap: 3, transform: [{ translateY: lift }, { scale }] }}>
        <View>
          <tab.Icon size={23} color={color} weight={focused ? "fill" : "duotone"} />
          {badge ? (
            <View style={[styles.badge, { borderColor: focused ? "#6d5efc" : c.tabBar }]}>
              <Text style={[styles.badgeText, { fontFamily: fonts.bodyHeavy }]}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <Text style={{ fontFamily: focused ? fonts.bodyHeavy : fonts.bodySemi, fontSize: 11, color }}>{tab.label}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Floating tab bar; a brand-gradient pill glides to the open tab. */
export function TabBar({ state, emitter, navigateToTab, navigation }) {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const count = useCart(cartCount);
  const [width, setWidth] = useState(0);
  const slide = useState(() => new Animated.Value(state.index))[0];
  const tabs = state.routes.length;
  const tabWidth = width ? (width - INSET * 2) / tabs : 0;

  useEffect(() => {
    Animated.spring(slide, { toValue: state.index, useNativeDriver: Platform.OS !== "web", speed: 16, bounciness: 7 }).start();
  }, [state.index, slide]);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={[
          styles.bar,
          { backgroundColor: c.tabBar, borderColor: isDark ? c.line : "rgba(15,23,42,0.06)" },
          Platform.select({
            web: { boxShadow: isDark ? "0 12px 32px rgba(0,0,0,0.55)" : "0 12px 32px rgba(49,46,129,0.18)" },
            android: { elevation: 14 },
            default: { shadowColor: isDark ? "#000" : "#312e81", shadowOpacity: isDark ? 0.5 : 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
          }),
        ]}
      >
        {tabWidth ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pill,
              {
                width: tabWidth,
                transform: [{ translateX: slide.interpolate({ inputRange: [0, Math.max(1, tabs - 1)], outputRange: [0, tabWidth * Math.max(1, tabs - 1)] }) }],
              },
            ]}
          >
            <LinearGradient colors={["#7c6cff", "#4f46e5"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.pillFill} />
          </Animated.View>
        ) : null}
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          return (
            <TabItem
              key={route.key}
              route={route}
              focused={focused}
              badge={route.name === "cart" && count > 0 ? (count > 9 ? "9+" : String(count)) : null}
              onPress={() => {
                tapFeedback();
                // SDK 58 tab bars get emitter + navigateToTab (older versions passed navigation).
                const emit = emitter?.emit ?? navigation?.emit;
                const event = emit ? emit({ type: "tabPress", target: route.key, canPreventDefault: true }) : null;
                if (focused || event?.defaultPrevented) return;
                if (navigateToTab) navigateToTab(route.key);
                else navigation?.navigate(route.name);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", paddingHorizontal: 14 },
  bar: {
    width: "100%",
    maxWidth: 480,
    height: BAR,
    borderRadius: BAR / 2,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: INSET,
  },
  pill: { position: "absolute", left: INSET, top: INSET, bottom: INSET, paddingHorizontal: 3 },
  pillFill: { flex: 1, borderRadius: (BAR - INSET * 2) / 2 },
  item: { flex: 1, height: "100%", alignItems: "center", justifyContent: "center", zIndex: 1 },
  badge: {
    position: "absolute",
    top: -6,
    right: -11,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: "#f43f5e",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  badgeText: { color: "#fff", fontSize: 9.5 },
});
