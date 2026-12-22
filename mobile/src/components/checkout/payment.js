import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { PayLogo } from "../PayLogo";
import * as Clipboard from "expo-clipboard";
import { Check, X } from "lucide-react-native";
import { iconFor } from "../icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { formatPkr } from "../../lib/format";
import { T, Tap, tapFeedback } from "../ui";

// Phosphor icons (duotone) with lucide-style props.
const Copy = iconFor("copy");
const ImagePlus = iconFor("image");
const RefreshCw = iconFor("refresh");

/** "Pay some now & save": the four advance plans, each with the server's saving and amount to pay now. */
export function PlanPicker({ plans, value, onChange, loading }) {
  const { c } = useTheme();
  return (
    <View style={styles.planGrid} accessibilityRole="radiogroup">
      {plans.map((plan) => {
        const selected = value === plan.id;
        const save = plan.discountAmount || 0;
        const best = plan.id === "100";
        return (
          <Tap
            key={plan.id}
            onPress={() => onChange(plan.id)}
            scaleTo={0.97}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={styles.planCell}
          >
            <View
              style={[
                styles.plan,
                {
                  borderColor: selected ? c.success : c.line,
                  backgroundColor: selected ? c.successSoft : c.surfaceAlt,
                },
              ]}
            >
              <View style={styles.planTop}>
                <Text numberOfLines={1} style={[type.cardTitle, { flex: 1, fontSize: 14, color: c.ink }]}>
                  {plan.label}
                </Text>
                <View style={[styles.radio, { borderColor: selected ? c.success : c.muted, backgroundColor: selected ? c.success : "transparent" }]}>
                  {selected ? <Check size={11} color="#fff" strokeWidth={3.4} /> : null}
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                {plan.discountPercent > 0 ? (
                  <View style={[styles.badge, { backgroundColor: c.success }]}>
                    <Text style={[type.badge, { color: "#fff" }]}>−{plan.discountPercent}%</Text>
                  </View>
                ) : (
                  <View style={[styles.badge, { backgroundColor: c.sunken }]}>
                    <Text style={[type.badge, { color: c.inkSoft }]}>COD</Text>
                  </View>
                )}
                {best ? (
                  <View style={[styles.badge, { backgroundColor: c.sun }]}>
                    <Text style={[type.badge, { color: "#0f172a" }]}>BEST</Text>
                  </View>
                ) : null}
              </View>
              {loading && !plan.known ? (
                <View style={[styles.planSkeleton, { backgroundColor: c.shimmer }]} />
              ) : (
                <View style={{ gap: 1 }}>
                  <Text style={[type.label, { fontSize: 12, color: save > 0 ? c.success : c.muted }]}>
                    {save > 0 ? `Save ${formatPkr(save)}` : "No advance"}
                  </Text>
                  <Text style={[type.caption, { color: c.muted }]}>
                    {plan.id === "none" ? "Pay the rider" : "Pay now "}
                    {plan.id === "none" ? null : (
                      <Text style={{ fontFamily: type.price.fontFamily, color: c.ink }}>{formatPkr(plan.advanceAmount)}</Text>
                    )}
                  </Text>
                </View>
              )}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/** Same logos as the website's checkout (frontend/public/trust). */
function MethodLogo({ id }) {
  return <PayLogo id={id} height={44} square radius={13} />;
}

export function methodAccent(method) {
  return method?.accent || (method?.id === "jazzcash" ? "#E31C79" : method?.id === "easypaisa" ? "#00A838" : "#0F766E");
}

/** Cash on delivery, JazzCash or EasyPaisa. With an advance plan only the wallets are offered. */
export function MethodPicker({ methods, value, onChange }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 9 }} accessibilityRole="radiogroup">
      {methods.map((method) => {
        const selected = value === method.id;
        const accent = methodAccent(method);
        return (
          <Tap key={method.id} onPress={() => onChange(method.id)} scaleTo={0.98} accessibilityRole="radio" accessibilityState={{ selected }}>
            <View
              style={[
                styles.method,
                { borderColor: selected ? accent : c.line, backgroundColor: selected ? c.surface : c.surfaceAlt },
              ]}
            >
              <MethodLogo id={method.id} accent={accent} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[type.cardTitle, { fontSize: 14.5, lineHeight: 19, color: c.ink }]}>{method.label}</Text>
                <Text numberOfLines={1} style={[type.caption, { fontSize: 12, color: c.muted }]}>
                  {method.id === "cod" ? "Pay cash when the parcel arrives" : "Send money, then attach the receipt"}
                </Text>
              </View>
              <View style={[styles.radio, { width: 22, height: 22, borderRadius: 11, borderColor: selected ? accent : c.muted, backgroundColor: selected ? accent : "transparent" }]}>
                {selected ? <Check size={12} color="#fff" strokeWidth={3.4} /> : null}
              </View>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

function CopyButton({ value }) {
  const { c } = useTheme();
  const [copied, setCopied] = useState(false);
  return (
    <Tap
      onPress={async () => {
        try {
          await Clipboard.setStringAsync(value);
          setCopied(true);
          tapFeedback("success");
          setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
      haptic={false}
      accessibilityLabel="Copy account number"
      style={[styles.copy, { backgroundColor: c.surface, borderColor: c.line }]}
    >
      {copied ? <Check size={13} color={c.success} strokeWidth={2.8} /> : <Copy size={13} color={c.ink} strokeWidth={2.4} />}
      <Text style={[type.buttonSm, { fontSize: 12, color: copied ? c.success : c.ink }]}>{copied ? "Copied" : "Copy"}</Text>
    </Tap>
  );
}

/** The store's wallet account, the amount to send, and the receipt picture. */
export function WalletPanel({ method, wantsAdvance, amount, balance, receipt, picking, error, onPick, onClear }) {
  const { c } = useTheme();
  const accent = methodAccent(method);
  return (
    <View style={[styles.wallet, { borderColor: c.line, backgroundColor: c.surfaceAlt }]}>
      <View style={[styles.walletStripe, { backgroundColor: accent }]} />
      <View style={{ gap: 4 }}>
        <Text style={[type.badge, { letterSpacing: 1, color: c.muted, textTransform: "uppercase" }]}>
          Send {method.label} {wantsAdvance ? "advance" : "payment"} to
        </Text>
        <T v="small" color="muted">
          {method.accountName || "Masti Mall"}
        </T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Text selectable style={[type.priceLg, { fontSize: 21, letterSpacing: 0.8, color: c.ink }]}>
            {method.accountNumber || "—"}
          </Text>
          {method.accountNumber ? <CopyButton value={method.accountNumber} /> : null}
        </View>
        {!method.accountNumber ? (
          <T v="small" color="sale">
            Account details are loading. Pull to refresh or try again in a moment.
          </T>
        ) : null}
      </View>

      <View style={[styles.amountBox, { backgroundColor: c.surface, borderColor: c.line }]}>
        <View style={{ flex: 1 }}>
          <T v="tiny" color="muted">
            AMOUNT TO SEND NOW
          </T>
          <Text style={[type.priceLg, { fontSize: 20, lineHeight: 26, color: accent }]}>{amount == null ? "…" : formatPkr(amount)}</Text>
        </View>
        {wantsAdvance && balance > 0 ? (
          <View style={{ alignItems: "flex-end" }}>
            <T v="tiny" color="muted">
              ON DELIVERY
            </T>
            <Text style={[type.price, { color: c.ink }]}>{formatPkr(balance)}</Text>
          </View>
        ) : null}
      </View>

      {receipt ? (
        <View style={[styles.receipt, { borderColor: c.success, backgroundColor: c.surface }]}>
          <Image source={{ uri: receipt.uri }} style={styles.receiptThumb} contentFit="cover" />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Check size={14} color={c.success} strokeWidth={3} />
              <Text style={[type.label, { fontSize: 13, color: c.success }]}>Receipt attached</Text>
            </View>
            <Text numberOfLines={1} style={[type.caption, { fontSize: 12, color: c.muted }]}>
              {receipt.name}
            </Text>
            <Tap onPress={onPick} haptic={false} style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
              <RefreshCw size={12} color={c.brand} strokeWidth={2.4} />
              <Text style={[type.label, { fontSize: 12, color: c.brand }]}>Replace</Text>
            </Tap>
          </View>
          <Tap onPress={onClear} accessibilityLabel="Remove receipt" style={[styles.clear, { backgroundColor: c.sunken }]}>
            <X size={15} color={c.ink} strokeWidth={2.4} />
          </Tap>
        </View>
      ) : (
        <Tap onPress={onPick} disabled={picking} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Attach payment receipt">
          <View style={[styles.drop, { borderColor: error ? c.sale : c.brand, backgroundColor: c.brandSoft }]}>
            {picking ? <ActivityIndicator color={c.brand} /> : <ImagePlus size={24} color={c.brand} strokeWidth={2.1} />}
            <Text style={[type.label, { fontSize: 14, lineHeight: 19, color: c.ink }]}>
              {picking ? "Preparing picture…" : wantsAdvance ? "Attach advance receipt" : "Attach receipt"}
            </Text>
            <T v="tiny" color="muted">
              Screenshot from your wallet app · required
            </T>
          </View>
        </Tap>
      )}
      {error ? <Text style={[type.caption, { fontSize: 12, color: c.sale }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  planGrid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 },
  planCell: { width: "50%", padding: 5 },
  plan: { borderWidth: 2, borderRadius: 18, padding: 12, gap: 8, minHeight: 118 },
  planTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  planSkeleton: { height: 30, borderRadius: 8 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  method: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 2, borderRadius: 18, padding: 12 },
  logo: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", gap: 1 },
  wallet: { borderWidth: 1, borderRadius: 18, padding: 14, paddingTop: 16, gap: 12, overflow: "hidden" },
  walletStripe: { position: "absolute", top: 0, left: 0, right: 0, height: 4 },
  amountBox: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 14, padding: 12 },
  copy: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, height: 30, borderRadius: 999, borderWidth: 1 },
  drop: { alignItems: "center", justifyContent: "center", gap: 5, borderWidth: 2, borderStyle: "dashed", borderRadius: 16, paddingVertical: 20, paddingHorizontal: 12 },
  receipt: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 10 },
  receiptThumb: { width: 62, height: 62, borderRadius: 10 },
  clear: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
