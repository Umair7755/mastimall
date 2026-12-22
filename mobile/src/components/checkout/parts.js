import { forwardRef, useState } from "react";
import { Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { Check } from "lucide-react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { T, Tap } from "../ui";

/** A white (navy in dark mode) card with an icon title. */
export function Section({ icon: Icon, title, subtitle, right, children, style, tone }) {
  const { c, shadow } = useTheme();
  return (
    <View style={[styles.section, { backgroundColor: c.surface, borderColor: c.line }, shadow(1), style]}>
      {title ? (
        <View style={styles.sectionHead}>
          {Icon ? (
            <View style={[styles.sectionIcon, { backgroundColor: tone?.bg || c.brandSoft }]}>
              <Icon size={17} color={tone?.fg || c.brand} strokeWidth={2.3} />
            </View>
          ) : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[type.sectionTitle, { fontSize: 17, color: c.ink }]}>{title}</Text>
            {subtitle ? (
              <T v="small" color="muted" style={{ marginTop: 1 }}>
                {subtitle}
              </T>
            ) : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Labelled text box with a focus ring and an error line. */
export const Field = forwardRef(function Field({ label, hint, error, optional, style, multiline, onFocus, onBlur, ...props }, ref) {
  const { c, fonts } = useTheme();
  const [focused, setFocused] = useState(false);
  const border = error ? c.sale : focused ? c.brand : c.line;
  return (
    <View style={[{ gap: 6 }, style]}>
      <View style={styles.labelRow}>
        <Text style={[type.label, { fontSize: 13, color: c.inkSoft }]}>{label}</Text>
        {optional ? <Text style={[type.caption, { color: c.muted }]}>Optional</Text> : null}
        {hint && !optional ? <Text style={[type.caption, { color: c.muted }]}>{hint}</Text> : null}
      </View>
      <TextInput
        ref={ref}
        placeholderTextColor={c.muted}
        selectionColor={c.brand}
        cursorColor={c.brand}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          {
            borderColor: border,
            backgroundColor: focused ? c.surface : c.surfaceAlt,
            color: c.ink,
            fontFamily: fonts.bodySemi,
          },
          multiline ? { minHeight: 92, paddingTop: 12, paddingBottom: 12 } : null,
          focused && !error ? { boxShadow: `0px 0px 0px 3px ${c.brandSoft}` } : null,
          Platform.OS === "web" ? { outlineStyle: "none" } : null,
        ]}
        {...props}
      />
      {error ? <Text style={[type.caption, { fontSize: 12, color: c.sale }]}>{error}</Text> : null}
    </View>
  );
});

/** 1 Delivery · 2 Payment · 3 Review. Done steps can be tapped to go back. */
export function StepBar({ steps, step, onStep }) {
  const { c } = useTheme();
  return (
    <View style={styles.steps}>
      {steps.map((label, index) => {
        const done = index < step;
        const active = index === step;
        return (
          <Tap
            key={label}
            onPress={() => onStep(index)}
            disabled={index > step}
            haptic={false}
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel={`Step ${index + 1}: ${label}`}
            style={{ flex: 1, opacity: 1 }}
          >
            <View style={{ gap: 7 }}>
              <View style={[styles.stepTrack, { backgroundColor: c.sunken }]}>
                <View style={[styles.stepFill, { width: done || active ? "100%" : "0%", backgroundColor: done ? c.success : c.brand }]} />
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View
                  style={[
                    styles.stepDot,
                    { backgroundColor: done ? c.success : active ? c.brand : c.sunken },
                  ]}
                >
                  {done ? (
                    <Check size={11} color="#fff" strokeWidth={3.2} />
                  ) : (
                    <Text style={[type.badge, { letterSpacing: 0, color: active ? "#fff" : c.muted }]}>{index + 1}</Text>
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  style={[type.label, { color: active ? c.ink : done ? c.inkSoft : c.muted, flexShrink: 1 }]}
                >
                  {label}
                </Text>
              </View>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/** Label on the left, amount on the right. */
export function Row({ label, value, tone, strong, style }) {
  const { c } = useTheme();
  const color = tone === "success" ? c.success : tone === "sun" ? (c.scheme === "dark" ? c.sun : "#b45309") : tone === "muted" ? c.muted : c.ink;
  return (
    <View style={[styles.row, style]}>
      <Text style={[strong ? type.label : type.body, { flex: 1, fontSize: strong ? 14.5 : 13.5, lineHeight: 19, color: tone ? color : c.inkSoft }]}>{label}</Text>
      <Text style={[type.price, { fontSize: strong ? 15 : 13.5, color, fontVariant: ["tabular-nums"] }]}>{value}</Text>
    </View>
  );
}

/** Round check box that toggles. */
export function CheckBox({ checked, onChange, children, error }) {
  const { c } = useTheme();
  return (
    <Tap onPress={() => onChange(!checked)} haptic="light" scaleTo={0.98} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <View style={[styles.check, { backgroundColor: c.surfaceAlt, borderColor: error ? c.sale : checked ? c.brand : c.line }]}>
        <View style={[styles.checkBox, { borderColor: checked ? c.brand : c.muted, backgroundColor: checked ? c.brand : "transparent" }]}>
          {checked ? <Check size={13} color="#fff" strokeWidth={3.2} /> : null}
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </Tap>
  );
}

/** Pill switch. */
export function Switch({ on, color }) {
  const { c } = useTheme();
  return (
    <View style={[styles.switch, { backgroundColor: on ? color || c.brand : c.line }]}>
      <View style={[styles.knob, { transform: [{ translateX: on ? 18 : 0 }] }]} />
    </View>
  );
}

export function Notice({ tone = "info", icon: Icon, children, style }) {
  const { c } = useTheme();
  const palette = {
    info: { bg: c.brandSoft, fg: c.brand, text: c.ink },
    success: { bg: c.successSoft, fg: c.success, text: c.ink },
    warn: { bg: c.accentSoft, fg: c.scheme === "dark" ? c.sun : "#b45309", text: c.ink },
    danger: { bg: c.saleSoft, fg: c.sale, text: c.ink },
    teal: { bg: c.tealSoft, fg: c.scheme === "dark" ? "#2dd4bf" : "#0f766e", text: c.ink },
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: palette.bg }, style]}>
      {Icon ? <Icon size={16} color={palette.fg} strokeWidth={2.3} style={{ marginTop: 1 }} /> : null}
      <Text style={[type.body, { flex: 1, fontSize: 12.5, lineHeight: 18, color: palette.text }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 14 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 11 },
  sectionIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  labelRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  input: { minHeight: 50, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, fontSize: 15.5 },
  steps: { flexDirection: "row", gap: 10 },
  stepTrack: { height: 4, borderRadius: 2, overflow: "hidden" },
  stepFill: { height: "100%", borderRadius: 2 },
  stepDot: { width: 19, height: 19, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  check: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 13, borderRadius: 16, borderWidth: 1.5 },
  checkBox: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, alignItems: "center", justifyContent: "center", marginTop: 1 },
  switch: { width: 44, height: 26, borderRadius: 13, padding: 3 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff" },
  notice: { flexDirection: "row", alignItems: "flex-start", gap: 9, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14 },
});
