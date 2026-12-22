// Building blocks for the account screens (sign-in, Me, orders, tracking).
import { useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";
import { iconFor } from "../icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { IconButton, T, Tap } from "../ui";
import { assetUrl } from "../../lib/api";
import { formatPkr } from "../../lib/format";
import { ORDER_STEPS, initials, orderDate, statusOf, toneColors } from "../../lib/account";

// Phosphor icons (duotone) with lucide-style props.
const AlertCircle = iconFor("warning");
const ArrowLeft = iconFor("arrowLeft");
const Camera = iconFor("camera");
const CheckCircle2 = iconFor("checkCircle");
const Eye = iconFor("eye");
const EyeOff = iconFor("eyeSlash");
const Package = iconFor("package");
const PackageCheck = iconFor("verified");
const PackageSearch = iconFor("package");
const PartyPopper = iconFor("confetti");
const Truck = iconFor("truck");
const UserRound = iconFor("user");
const XCircle = iconFor("xCircle");

/* ---------- Screen header (back + title) for stack screens ---------- */

export function ScreenHeader({ title, subtitle, right }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: c.canvas }]}>
      <IconButton icon={ArrowLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/account"))} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={[type.sectionTitle, { color: c.ink }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={[type.caption, { color: c.muted }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right || null}
    </View>
  );
}

/* ---------- Card ---------- */

export function Card({ children, style, padded = true }) {
  const { c, radius, shadow, isDark } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.line, padding: padded ? 16 : 0 },
        isDark ? null : shadow(1),
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Small icon tile + title (+ hint) row used at the top of cards. */
export function CardTitle({ icon: Icon, title, hint, tone, iconColor, right }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={[styles.iconTile, { backgroundColor: tone || c.brandSoft }]}>
        <Icon size={18} color={iconColor || c.brand} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[type.cardTitle, { fontSize: 15, lineHeight: 20, color: c.ink }]}>{title}</Text>
        {hint ? <Text style={[type.caption, { color: c.muted, marginTop: 1 }]}>{hint}</Text> : null}
      </View>
      {right || null}
    </View>
  );
}

/* ---------- Text field ---------- */

export function Field({ label, hint, error, secure, value, onChangeText, inputRef, style, ...props }) {
  const { c, radius } = useTheme();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const borderColor = error ? c.sale : focused ? c.brand : c.line;
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <Text style={[type.label, { color: c.inkSoft }]}>{label}</Text> : null}
      <View
        style={[
          styles.inputBox,
          { borderRadius: radius.md, borderColor, backgroundColor: focused ? c.surface : c.surfaceAlt, borderWidth: focused || error ? 1.5 : 1 },
        ]}
      >
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secure && !shown}
          placeholderTextColor={c.muted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[type.body, styles.input, { color: c.ink }, Platform.OS === "web" ? { outlineStyle: "none" } : null]}
          {...props}
        />
        {secure ? (
          <Pressable
            onPress={() => setShown((v) => !v)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={shown ? "Hide password" : "Show password"}
            style={{ paddingHorizontal: 12, height: "100%", justifyContent: "center" }}
          >
            {shown ? <EyeOff size={18} color={c.muted} /> : <Eye size={18} color={c.muted} />}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={[type.caption, { color: c.sale }]}>{error}</Text>
      ) : hint ? (
        <Text style={[type.caption, { color: c.muted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** Inline message: error (rose) or success (green). */
export function Notice({ text, kind = "error", style }) {
  const { c } = useTheme();
  if (!text) return null;
  const colors = toneColors(kind === "error" ? "rose" : kind === "info" ? "brand" : "green", c);
  const Icon = kind === "error" ? AlertCircle : CheckCircle2;
  return (
    <View style={[{ flexDirection: "row", gap: 8, alignItems: "flex-start", backgroundColor: colors.bg, borderRadius: 12, padding: 10 }, style]}>
      <Icon size={16} color={colors.fg} style={{ marginTop: 1 }} />
      <Text style={[type.caption, { fontSize: 12.5, lineHeight: 17, color: colors.fg, flex: 1 }]}>{text}</Text>
    </View>
  );
}

/** Full-width action button with a spinner while busy. */
export function ActionButton({ label, onPress, busy, disabled, variant = "brand", icon: Icon, style, size = "lg" }) {
  const { c, radius } = useTheme();
  const palette = {
    brand: { bg: c.scheme === "dark" ? "#5b4cf0" : c.brand, fg: "#fff" },
    ink: { bg: c.ink, fg: c.canvas },
    ghost: { bg: c.surface, fg: c.ink, border: c.line },
    danger: { bg: c.saleSoft, fg: c.sale },
    sun: { bg: c.sun, fg: "#17171c" },
  }[variant];
  const height = size === "lg" ? 50 : 42;
  return (
    <Tap
      onPress={busy || disabled ? undefined : onPress}
      disabled={disabled}
      haptic="medium"
      accessibilityRole="button"
      style={[
        {
          height,
          borderRadius: radius.md,
          backgroundColor: palette.bg,
          borderWidth: palette.border ? 1 : 0,
          borderColor: palette.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          paddingHorizontal: 18,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={palette.fg} /> : Icon ? <Icon size={size === "lg" ? 18 : 16} color={palette.fg} strokeWidth={2.2} /> : null}
      <Text style={[size === "lg" ? type.button : type.buttonSm, { color: palette.fg }]}>{label}</Text>
    </Tap>
  );
}

/* ---------- Status badge ---------- */

export function StatusBadge({ status, style }) {
  const { c } = useTheme();
  const info = statusOf(status);
  const colors = toneColors(info.tone, c);
  return (
    <View style={[{ backgroundColor: colors.bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }, style]}>
      <Text style={[type.badge, { color: colors.fg, letterSpacing: 0.2 }]}>{info.label}</Text>
    </View>
  );
}

/* ---------- Avatar ---------- */

export function UserAvatar({ user, size = 56, ring = true }) {
  const { c } = useTheme();
  const [broken, setBroken] = useState("");
  const src = user?.avatar && broken !== user.avatar ? user.avatar : "";
  const letters = initials(user?.name);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        backgroundColor: c.sun,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: ring ? 2.5 : 0,
        borderColor: "rgba(255,255,255,0.85)",
      }}
    >
      {src ? (
        <Image source={{ uri: src }} style={{ width: "100%", height: "100%" }} contentFit="cover" onError={() => setBroken(src)} />
      ) : letters ? (
        <Text style={{ fontFamily: "Fredoka_600SemiBold", fontSize: Math.round(size * 0.38), color: "#17171c" }}>{letters}</Text>
      ) : (
        <UserRound size={size * 0.5} color="#17171c" strokeWidth={2.2} />
      )}
    </View>
  );
}

/** Avatar with a camera badge; tap to change. */
export function AvatarEditor({ user, size = 68, busy, onPress }) {
  const { c } = useTheme();
  return (
    <Tap onPress={busy ? undefined : onPress} scaleTo={0.95} accessibilityRole="button" accessibilityLabel="Change profile photo">
      <View>
        <UserAvatar user={user} size={size} />
        {busy ? (
          <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" }]}>
            <ActivityIndicator color="#fff" />
          </View>
        ) : null}
        <View style={[styles.cameraBadge, { backgroundColor: c.ink, borderColor: "#fff" }]}>
          <Camera size={13} color={c.canvas} strokeWidth={2.4} />
        </View>
      </View>
    </Tap>
  );
}

/* ---------- Order progress (same five steps as the website) ---------- */

const STEP_ICONS = { new: PartyPopper, confirmed: Check, packed: Package, shipped: Truck, delivered: PackageCheck };

export function OrderStatusTrack({ status, preview = false }) {
  const { c } = useTheme();
  const rose = toneColors("rose", c);
  if (!preview && (status === "cancelled" || status === "returned")) {
    return (
      <View style={[styles.trackBox, { backgroundColor: rose.bg, borderColor: "transparent", flexDirection: "row", alignItems: "center", gap: 12 }]}>
        <XCircle size={26} color={rose.fg} />
        <View style={{ flex: 1 }}>
          <Text style={[type.cardTitle, { fontSize: 15, color: rose.fg }]}>{status === "cancelled" ? "Order cancelled" : "Order returned"}</Text>
          <Text style={[type.caption, { color: rose.fg, opacity: 0.85 }]}>This order is no longer in delivery.</Text>
        </View>
      </View>
    );
  }
  const index = ORDER_STEPS.findIndex((step) => step.id === status);
  const current = preview ? -1 : Math.max(0, index);
  const delivered = !preview && status === "delivered";
  const green = toneColors("green", c);
  const doneColor = c.scheme === "dark" ? "#22c55e" : "#16a34a";
  const progress = preview || current <= 0 ? 0 : delivered ? 1 : current / (ORDER_STEPS.length - 1);
  return (
    <View style={[styles.trackBox, { backgroundColor: c.surface, borderColor: c.line }]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <View>
          <Text style={[type.badge, { color: c.muted, letterSpacing: 1 }]}>ORDER PROGRESS</Text>
          <Text style={[type.sectionTitle, { fontSize: 16, lineHeight: 21, color: c.ink, marginTop: 2 }]}>
            {preview ? "How tracking works" : ORDER_STEPS[current]?.label || "In progress"}
          </Text>
        </View>
        {!preview ? (
          <View style={{ backgroundColor: c.brandSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={[type.badge, { color: c.brand }]}>
              {Math.min(current + 1, ORDER_STEPS.length)}/{ORDER_STEPS.length}
            </Text>
          </View>
        ) : null}
      </View>
      <View>
        <View style={[styles.trackLine, { backgroundColor: c.line }]} />
        <View style={[styles.trackLine, { backgroundColor: doneColor, right: undefined, width: `${progress * 80}%` }]} />
        <View style={{ flexDirection: "row" }}>
          {ORDER_STEPS.map((step, i) => {
            const done = !preview && (i < current || delivered);
            const active = !preview && i === current && !delivered;
            const Icon = done ? Check : STEP_ICONS[step.id];
            return (
              <View key={step.id} style={{ flex: 1, alignItems: "center" }}>
                <View
                  style={[
                    styles.stepDot,
                    done
                      ? { backgroundColor: doneColor, borderColor: doneColor }
                      : active
                        ? { backgroundColor: c.sun, borderColor: c.sun }
                        : { backgroundColor: c.sunken, borderColor: c.line, borderStyle: "dashed" },
                  ]}
                >
                  <Icon size={14} color={done ? "#fff" : active ? "#17171c" : c.muted} strokeWidth={2.5} />
                </View>
                <Text
                  numberOfLines={1}
                  style={[type.caption, { fontSize: 10.5, marginTop: 6, color: done ? green.fg : active ? c.ink : c.muted, fontFamily: done || active ? "Nunito_700Bold" : "Nunito_600SemiBold" }]}
                >
                  {step.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/* ---------- Order card (history list) ---------- */

export function OrderThumb({ src, size = 56 }) {
  const { c } = useTheme();
  const [failed, setFailed] = useState("");
  const url = assetUrl(src);
  return (
    <View style={{ width: size, height: size, borderRadius: 14, backgroundColor: c.sunken, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <PackageSearch size={20} color={c.muted} />
      {url && failed !== url ? (
        <Image source={{ uri: url }} style={[StyleSheet.absoluteFill, { backgroundColor: "#fff" }]} contentFit="cover" onError={() => setFailed(url)} />
      ) : null}
    </View>
  );
}

export function OrderCard({ order, onPress }) {
  const { c } = useTheme();
  const first = order.items?.[0];
  const more = Math.max(0, (order.items?.length || 0) - 1);
  return (
    <Tap onPress={onPress} scaleTo={0.98} style={[styles.orderCard, { backgroundColor: c.surface, borderColor: c.line }]}>
      <OrderThumb src={first?.image} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text numberOfLines={1} style={[type.cardTitle, { color: c.ink, flex: 1 }]}>
            {order.orderNumber}
          </Text>
          <StatusBadge status={order.status} />
        </View>
        <Text numberOfLines={1} style={[type.caption, { fontSize: 12.5, lineHeight: 17, color: c.muted }]}>
          {first?.title || "Order"}
          {more ? ` + ${more} more` : ""}
        </Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={[type.caption, { color: c.muted }]}>{orderDate(order.createdAt)}</Text>
          <Text style={[type.price, { fontSize: 14, color: c.ink }]}>{formatPkr(order.total)}</Text>
        </View>
      </View>
    </Tap>
  );
}

/* ---------- Confirm sheet (works on web too, unlike Alert with buttons) ---------- */

export function ConfirmSheet({ visible, title, text, confirmLabel, danger, busy, error, onConfirm, onClose, children }) {
  const { c, radius } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={busy ? undefined : onClose} />
      <View style={{ flex: 1, justifyContent: "flex-end", pointerEvents: "box-none" }}>
        <View
          style={{
            backgroundColor: c.surface,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            padding: 20,
            paddingBottom: 20 + insets.bottom,
            gap: 12,
            width: "100%",
            maxWidth: 560,
            alignSelf: "center",
            borderWidth: c.scheme === "dark" ? 1 : 0,
            borderColor: c.line,
          }}
        >
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: c.line, marginBottom: 4 }} />
          <T v="title">{title}</T>
          {text ? <Text style={[type.body, { color: c.inkSoft }]}>{text}</Text> : null}
          {children}
          <Notice text={error} />
          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <ActionButton label="Cancel" variant="ghost" onPress={onClose} disabled={busy} style={{ flex: 1 }} />
            <ActionButton label={confirmLabel} variant={danger ? "danger" : "brand"} busy={busy} onPress={onConfirm} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 10 },
  iconTile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  inputBox: { height: 50, flexDirection: "row", alignItems: "center" },
  input: { flex: 1, height: "100%", paddingHorizontal: 14, paddingVertical: 0 },
  cameraBadge: { position: "absolute", right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  trackBox: { borderRadius: 18, borderWidth: 1, padding: 14 },
  trackLine: { position: "absolute", top: 15, left: "10%", right: "10%", height: 3, borderRadius: 2 },
  stepDot: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  orderCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 18, borderWidth: 1 },
});
