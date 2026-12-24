import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, Linking, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { Check, X } from "../components/glyphs";
import { iconFor } from "../components/icons";
import { useTheme } from "../theme/ThemeProvider";
import { type } from "../theme/tokens";
import { assetUrl } from "../lib/api";
import { formatPkr } from "../lib/format";
import { SUPPORT_WHATSAPP_URL, advancePlanMeta, useLastOrder } from "../lib/checkout";
import { EmptyState, IconButton, T, Tap, tapFeedback } from "../components/ui";
import { Row, Section } from "../components/checkout/parts";
import { GradientButton } from "../components/checkout/summary";

// Phosphor icons (duotone) with lucide-style props.
const Copy = iconFor("copy");
const MessageCircle = iconFor("whatsapp");
const PackageCheck = iconFor("verified");
const PhoneCall = iconFor("phoneCall");
const Rocket = iconFor("rocket");
const ShoppingBag = iconFor("bag");
const Sparkles = iconFor("sparkle");
const Truck = iconFor("truck");

const CONFETTI = ["#7c6cff", "#fbbf24", "#fb7185", "#22c55e", "#38bdf8", "#f472b6"];
const native = Platform.OS !== "web";

function Confetti({ width }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 22 }, (_, index) => ({
        key: index,
        left: ((index * 37) % 100) / 100,
        size: 6 + (index % 3) * 3,
        color: CONFETTI[index % CONFETTI.length],
        delay: (index % 7) * 90,
        drift: ((index % 5) - 2) * 18,
        round: index % 2 === 0,
        fall: new Animated.Value(0),
      })),
    []
  );
  useEffect(() => {
    Animated.stagger(
      30,
      pieces.map((piece) =>
        Animated.timing(piece.fall, { toValue: 1, duration: 1700, delay: piece.delay, easing: Easing.out(Easing.quad), useNativeDriver: native })
      )
    ).start();
  }, [pieces]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece) => (
        <Animated.View
          key={piece.key}
          style={{
            position: "absolute",
            top: -12,
            left: piece.left * width,
            width: piece.size,
            height: piece.round ? piece.size : piece.size * 1.8,
            borderRadius: piece.round ? piece.size : 2,
            backgroundColor: piece.color,
            opacity: piece.fall.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: piece.fall.interpolate({ inputRange: [0, 1], outputRange: [0, 380] }) },
              { translateX: piece.fall.interpolate({ inputRange: [0, 1], outputRange: [0, piece.drift] }) },
              { rotate: piece.fall.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${piece.drift * 12}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

function Celebration({ orderNumber }) {
  const float = useState(() => new Animated.Value(0))[0];
  const enter = useState(() => new Animated.Value(0))[0];
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, useNativeDriver: native, speed: 10, bounciness: 8 }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(float, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [float, enter]);

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }, { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
      }}
    >
      <LinearGradient colors={["#312e81", "#4f46e5", "#db2777"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.heroGlow} />
        <Animated.View style={[styles.heroIcon, { transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }]}>
          <Rocket size={30} color="#fbbf24" strokeWidth={2.2} />
        </Animated.View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <Sparkles size={12} color="#fbbf24" strokeWidth={2.4} />
          <Text style={[type.badge, { color: "#fbbf24", letterSpacing: 1.4 }]}>CONGRATULATIONS</Text>
        </View>
        <Text style={[type.screenTitle, { color: "#fff", fontSize: 28, lineHeight: 33, textAlign: "center" }]}>Order placed!</Text>
        <Text style={[type.body, { color: "rgba(255,255,255,0.86)", textAlign: "center" }]}>Shukriya! We will confirm it on WhatsApp soon.</Text>
        {orderNumber ? (
          <Tap
            onPress={async () => {
              try {
                await Clipboard.setStringAsync(orderNumber);
                setCopied(true);
                tapFeedback("success");
                setTimeout(() => setCopied(false), 1600);
              } catch {
                setCopied(false);
              }
            }}
            haptic={false}
            accessibilityLabel="Copy order number"
            style={styles.orderPill}
          >
            <Text style={[type.caption, { color: "rgba(255,255,255,0.8)" }]}>Order</Text>
            <Text style={[type.price, { color: "#fff", letterSpacing: 0.6 }]}>{orderNumber}</Text>
            {copied ? <Check size={14} color="#86efac" strokeWidth={3} /> : <Copy size={14} color="#fff" strokeWidth={2.4} />}
          </Tap>
        ) : null}
      </LinearGradient>
    </Animated.View>
  );
}

function methodLabel(method) {
  if (method === "jazzcash") return "JazzCash";
  if (method === "easypaisa") return "EasyPaisa";
  return "Cash on delivery";
}

export default function OrderPlacedScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams();
  const last = useLastOrder((state) => state.last);
  const [hydrated, setHydrated] = useState(() => useLastOrder.persist.hasHydrated());
  useEffect(() => {
    if (hydrated) return undefined;
    return useLastOrder.persist.onFinishHydration(() => setHydrated(true));
  }, [hydrated]);

  const orderNumber = String(params.order || last?.orderNumber || "");
  const order = last && last.orderNumber === orderNumber ? last.order : null;
  const phone = last?.orderNumber === orderNumber ? last.phone : "";
  const payment = order?.payment || {};
  const advance = payment.advancePlan && payment.advancePlan !== "none";
  const wallet = payment.method === "jazzcash" || payment.method === "easypaisa";

  function track() {
    router.replace({ pathname: "/order/[orderNumber]", params: { orderNumber, ...(phone ? { phone } : {}) } });
  }
  function shop() {
    router.dismissTo("/");
  }
  const whatsappText = `Assalam o Alaikum! I just placed order ${orderNumber} on the Masti Mall app.`;

  if (!orderNumber && hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 8 }}>
        <EmptyState emoji="📦" title="No recent order" text="Your placed orders appear in Account → My orders." action="Continue shopping" onAction={shop} />
      </View>
    );
  }

  const steps = [
    {
      icon: PhoneCall,
      title: "We confirm your order",
      text: advance || wallet ? "We check your payment receipt and confirm on WhatsApp or a call." : "Our team confirms your order on WhatsApp or a quick call.",
    },
    { icon: PackageCheck, title: "Packed with care", text: "Your toys are checked and packed safely, usually within a day." },
    { icon: Truck, title: "On its way to you", text: "Lahore 1–2 working days · Punjab 2–3 · rest of Pakistan 4–6." },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 150 }}
      >
        <View style={styles.inner}>
          <View style={{ flexDirection: "row", justifyContent: "flex-end", marginBottom: 8 }}>
            <IconButton icon={X} label="Close" onPress={shop} />
          </View>
          <Celebration orderNumber={orderNumber} />

          <View style={{ gap: 14, marginTop: 14 }}>
            {order ? (
              <Section icon={ShoppingBag} title="Order summary" subtitle={order.customer?.city ? `Delivering to ${order.customer.city}` : undefined}>
                <View style={{ gap: 12 }}>
                  {(order.items || []).map((item) => {
                    const image = assetUrl(item.image);
                    return (
                      <View key={`${item.slug}-${item.title}`} style={styles.line}>
                        <View style={[styles.thumb, { backgroundColor: c.sunken }]}>
                          {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Text style={{ fontSize: 20 }}>🧸</Text>}
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text numberOfLines={2} style={[type.body, { fontFamily: "Nunito_600SemiBold", fontSize: 13, lineHeight: 18, color: c.ink }]}>
                            {item.title}
                          </Text>
                          <T v="tiny" color="muted" style={{ fontFamily: type.caption.fontFamily }}>
                            Qty {item.qty}
                          </T>
                        </View>
                        <Text style={[type.price, { fontSize: 13.5, color: c.ink }]}>{formatPkr(item.unitPrice * item.qty)}</Text>
                      </View>
                    );
                  })}
                </View>
                <View style={[styles.divider, { backgroundColor: c.line }]} />
                <View style={{ gap: 8 }}>
                  {payment.discountAmount > 0 ? (
                    <Row
                      tone="success"
                      label={payment.loyaltyAmount > 0 ? "Welcome-back discount" : `Advance discount (${payment.discountPercent || 0}%)`}
                      value={`−${formatPkr(payment.discountAmount)}`}
                    />
                  ) : null}
                  {payment.creditsUsed > 0 ? <Row tone="sun" label="Game credits" value={`−${formatPkr(payment.creditsUsed)}`} /> : null}
                  <Row label="Delivery" value={order.shipping?.fee ? formatPkr(order.shipping.fee) : "Free"} tone={order.shipping?.fee ? undefined : "success"} />
                  <Row
                    label="Payment"
                    value={`${advance ? `${advancePlanMeta(payment.advancePlan).short} advance · ` : ""}${methodLabel(payment.method)}`}
                    tone="muted"
                  />
                  {payment.advanceAmount > 0 ? (
                    <View style={[styles.split, { backgroundColor: c.successSoft }]}>
                      <Row label="Paid now" value={formatPkr(payment.advanceAmount)} strong />
                      {payment.balanceAmount > 0 ? <Row label="On delivery" value={formatPkr(payment.balanceAmount)} /> : null}
                    </View>
                  ) : null}
                  <View style={styles.totalRow}>
                    <Text style={[type.sectionTitle, { fontSize: 17, color: c.ink }]}>Total</Text>
                    <Text style={[type.priceLg, { color: c.brand }]}>{formatPkr(order.total)}</Text>
                  </View>
                </View>
              </Section>
            ) : null}

            <Section icon={Sparkles} title="What happens next">
              <View style={{ gap: 0 }}>
                {steps.map((item, index) => {
                  const Icon = item.icon;
                  const lastStep = index === steps.length - 1;
                  return (
                    <View key={item.title} style={{ flexDirection: "row", gap: 12 }}>
                      <View style={{ alignItems: "center" }}>
                        <View style={[styles.stepIcon, { backgroundColor: index === 0 ? c.brand : c.brandSoft }]}>
                          <Icon size={16} color={index === 0 ? "#fff" : c.brand} strokeWidth={2.3} />
                        </View>
                        {!lastStep ? <View style={[styles.stepLine, { backgroundColor: c.line }]} /> : null}
                      </View>
                      <View style={{ flex: 1, paddingBottom: lastStep ? 0 : 16, paddingTop: 2 }}>
                        <Text style={[type.cardTitle, { fontSize: 14, color: c.ink }]}>{item.title}</Text>
                        <T v="small" color="muted" style={{ fontFamily: type.body.fontFamily }}>
                          {item.text}
                        </T>
                      </View>
                    </View>
                  );
                })}
              </View>
            </Section>

            <Tap
              onPress={() => Linking.openURL(`${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(whatsappText)}`)}
              scaleTo={0.98}
              accessibilityRole="link"
              accessibilityLabel="Chat with us on WhatsApp"
            >
              <View style={[styles.whatsapp, { backgroundColor: c.successSoft, borderColor: c.scheme === "dark" ? "#14532d" : "#bbf7d0" }]}>
                <View style={[styles.waIcon, { backgroundColor: "#25D366" }]}>
                  <MessageCircle size={20} color="#fff" strokeWidth={2.3} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[type.cardTitle, { fontSize: 14, color: c.ink }]}>Need help with this order?</Text>
                  <T v="small" color="muted" style={{ fontFamily: type.body.fontFamily }}>
                    Chat with us on WhatsApp · 0323-4008282
                  </T>
                </View>
              </View>
            </Tap>
          </View>
        </View>
      </ScrollView>

      <Confetti width={width} />

      <View style={[styles.dock, { backgroundColor: c.surface, borderColor: c.line, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={[styles.inner, { flexDirection: "row", gap: 10 }]}>
          <Tap onPress={track} haptic="medium" accessibilityRole="button" style={[styles.secondary, { flex: 1 }]}>
            <Truck size={17} color="#0f172a" strokeWidth={2.3} />
            <Text style={[type.button, { color: "#0f172a" }]}>Track order</Text>
          </Tap>
          <GradientButton label="Keep shopping" icon={ShoppingBag} onPress={shop} style={{ flex: 1.2 }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { width: "100%", maxWidth: 640, alignSelf: "center", paddingHorizontal: 16 },
  hero: { borderRadius: 26, paddingHorizontal: 20, paddingVertical: 24, alignItems: "center", gap: 6, overflow: "hidden" },
  heroGlow: { position: "absolute", right: -40, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: "rgba(251,191,36,0.22)" },
  heroIcon: { width: 62, height: 62, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center", marginBottom: 6 },
  orderPill: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, paddingHorizontal: 16, height: 40, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 48, height: 48, borderRadius: 12, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  divider: { height: 1 },
  split: { padding: 12, borderRadius: 14, gap: 6 },
  totalRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 2 },
  stepIcon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  stepLine: { width: 2, flex: 1, marginVertical: 3, borderRadius: 1 },
  whatsapp: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 20, borderWidth: 1 },
  waIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  secondary: { height: 54, borderRadius: 16, backgroundColor: "#fbbf24", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  dock: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
