import { useState } from "react";
import { Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { useAuth } from "../../store/auth";
import { api } from "../../lib/api";
import { formatPkr } from "../../lib/format";
import { Skeleton, Tap } from "../../components/ui";
import { ActionButton, Card, Notice, OrderStatusTrack, OrderThumb, ScreenHeader, StatusBadge } from "../../components/account/kit";
import { TrackForm } from "../../components/account/TrackForm";
import { normalizePhone, orderDate, paymentLabel, prettyPhone } from "../../lib/account";

// Phosphor icons (duotone) with lucide-style props.
const Gift = iconFor("gift");
const Truck = iconFor("truck");
const MapPin = iconFor("mapPin");
const MessageCircle = iconFor("whatsapp");
const PackageSearch = iconFor("search");
const ShoppingBag = iconFor("bag");

const WHATSAPP = "923234008282";

function Line({ label, value, color, strong }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <Text style={[type.caption, { fontSize: 13, lineHeight: 18, color: color || c.muted, flexShrink: 1 }]}>{label}</Text>
      <Text style={[strong ? type.label : type.caption, { fontSize: 13, lineHeight: 18, color: color || c.inkSoft, textAlign: "right" }]}>{value}</Text>
    </View>
  );
}

function RewardBanner({ reward }) {
  const { c, isDark } = useTheme();
  const until = new Date(reward.expiresAt).toLocaleDateString("en-PK", { day: "numeric", month: "long", timeZone: "Asia/Karachi" });
  return (
    <LinearGradient
      colors={isDark ? ["#2e2913", "#1d2244"] : ["#fff8e6", "#ffffff", "#ecfdf5"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ borderRadius: 18, borderWidth: 1, borderColor: isDark ? "#4a3f17" : "#f5d48a", padding: 16, gap: 4 }}
    >
      <Text style={[type.badge, { color: isDark ? "#fcd34d" : "#b45309", letterSpacing: 1 }]}>THANK YOU FOR YOUR ORDER</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Gift size={18} color={isDark ? "#fcd34d" : "#b45309"} />
        <Text style={[type.sectionTitle, { fontSize: 17, color: c.ink, flex: 1 }]}>You get {reward.percent}% off your next order</Text>
      </View>
      <Text style={[type.body, { fontSize: 13, lineHeight: 19, color: c.muted }]}>
        Use the same phone number at checkout and it comes off by itself, up to {formatPkr(reward.maxAmount)}. Valid until {until}.
      </Text>
    </LinearGradient>
  );
}

const eventTime = (value) =>
  value ? new Date(value).toLocaleString("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";

/** Live courier steps, newest first. */
function CourierJourney({ shipping }) {
  const { c } = useTheme();
  const tracking = shipping?.tracking;
  if (!tracking) return null;
  const events = [...(tracking.events || [])].reverse();
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: c.brandSoft }}>
          <Truck size={20} color={c.brand} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.cardTitle, { fontSize: 16, lineHeight: 21, color: c.ink }]}>{tracking.label}</Text>
          <Text selectable style={[type.caption, { fontSize: 13, color: c.muted }]}>
            {shipping.courier} tracking number {shipping.trackingNumber}
          </Text>
        </View>
      </View>
      {events.map((event, index) => (
        <View key={`${events.length - index}-${event.text}`} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: index === 0 ? c.brand : c.line }} />
          <Text style={[index === 0 ? type.label : type.caption, { flex: 1, fontSize: 13, lineHeight: 19, color: index === 0 ? c.ink : c.muted }]}>{event.text}</Text>
          {event.at ? <Text style={[type.caption, { color: c.muted }]}>{eventTime(event.at)}</Text> : null}
        </View>
      ))}
      {tracking.updatedAt ? (
        <Text style={[type.caption, { color: c.muted }]}>
          Checked with {shipping.courier} {eventTime(tracking.updatedAt)}
        </Text>
      ) : null}
    </Card>
  );
}

export default function OrderScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams();
  const orderNumber = String(params.orderNumber || "");
  const token = useAuth((state) => state.token);
  const user = useAuth((state) => state.user);
  const phone = normalizePhone(params.phone || user?.phone || "");
  const [refreshing, setRefreshing] = useState(false);

  // Signed-in shoppers without a phone (Google) still have the order in their history.
  const fromHistory = (queryClient.getQueryData(["account", "orders", token]) || []).find((order) => order.orderNumber === orderNumber);

  const query = useQuery({
    queryKey: ["order", orderNumber, phone],
    enabled: Boolean(orderNumber && phone),
    queryFn: () => api(`/orders/${encodeURIComponent(orderNumber)}?phone=${encodeURIComponent(phone)}`),
    refetchInterval: 60 * 1000, // status changes in the admin show up while the screen is open
    staleTime: 10 * 1000,
  });

  const order = query.data?.order || fromHistory || null;
  const reward = query.data?.reward || null;
  const loading = query.isLoading && !order;

  const items = order?.items || [];
  const itemsTotal = items.reduce((sum, item) => sum + (Number(item.unitPrice) || 0) * (Number(item.qty) || 0), 0);
  const payment = order?.payment || {};

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScreenHeader title={`Order ${orderNumber}`} subtitle={order?.createdAt ? `Placed ${orderDate(order.createdAt, "long")}` : "Order details"} />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: insets.bottom + 32, gap: 14, width: "100%", maxWidth: 640, alignSelf: "center" }}
        refreshControl={
          phone ? (
            <RefreshControl
              refreshing={refreshing}
              tintColor={c.brand}
              colors={[c.brand]}
              onRefresh={async () => {
                setRefreshing(true);
                await query.refetch();
                setRefreshing(false);
              }}
            />
          ) : undefined
        }
      >
        {loading ? (
          <>
            <Skeleton style={{ height: 120, borderRadius: 18 }} />
            <Skeleton style={{ height: 260, borderRadius: 18 }} />
          </>
        ) : !order ? (
          <Card style={{ gap: 12 }}>
            <Notice
              text={query.isError ? (query.error?.status === 404 ? "Order not found. Check the number and the phone." : query.error?.message) : ""}
            />
            {!query.isError ? <Text style={[type.body, { color: c.muted }]}>Enter the phone number from the order to see it.</Text> : null}
            <TrackForm initialNumber={orderNumber} initialPhone={phone} replace />
          </Card>
        ) : (
          <>
            <OrderStatusTrack status={order.status} />
            <CourierJourney shipping={order.shipping} />
            {reward ? <RewardBanner reward={reward} /> : null}

            <Card padded={false} style={{ overflow: "hidden" }}>
              <View style={[styles.cardHead, { borderBottomColor: c.line, backgroundColor: c.surfaceAlt }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[type.badge, { color: c.muted, letterSpacing: 1 }]}>ORDER NUMBER</Text>
                  <Text style={[type.sectionTitle, { color: c.ink, marginTop: 2 }]}>{order.orderNumber}</Text>
                </View>
                <StatusBadge status={order.status} />
              </View>

              {phone || order.customer?.city ? (
                <View style={[styles.section, { borderBottomColor: c.line, gap: 6 }]}>
                  {order.customer?.name ? <Text style={[type.label, { color: c.ink }]}>{order.customer.name}</Text> : null}
                  {phone ? <Text style={[type.caption, { fontSize: 13, color: c.muted }]}>{prettyPhone(phone)}</Text> : null}
                  {order.customer?.city ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <MapPin size={14} color={c.brand} />
                      <Text style={[type.caption, { fontSize: 13, color: c.muted }]}>{order.customer.city}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <View style={[styles.section, { borderBottomColor: c.line, gap: 12 }]}>
                {items.map((item, index) => (
                  <Tap
                    key={`${item.slug}-${item.title}-${index}`}
                    onPress={item.slug ? () => router.push(`/product/${item.slug}`) : undefined}
                    haptic={false}
                    scaleTo={0.99}
                    style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
                  >
                    {item.image ? <OrderThumb src={item.image} size={52} /> : (
                      <View style={[styles.bagIcon, { backgroundColor: c.brandSoft }]}>
                        <ShoppingBag size={18} color={c.brand} />
                      </View>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={2} style={[type.cardTitle, { color: c.ink }]}>
                        {item.title}
                      </Text>
                      <Text style={[type.caption, { color: c.muted, marginTop: 2 }]}>
                        Qty {item.qty} · {formatPkr(item.unitPrice)} each
                      </Text>
                    </View>
                    <Text style={[type.price, { fontSize: 14, color: c.ink }]}>{formatPkr(item.unitPrice * item.qty)}</Text>
                  </Tap>
                ))}
              </View>

              <View style={[styles.section, { gap: 8, backgroundColor: c.surfaceAlt, borderBottomWidth: 0 }]}>
                <Line label={`Items (${items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)})`} value={formatPkr(order.subtotal ?? itemsTotal)} />
                {payment.discountAmount > 0 ? (
                  <Line
                    label={payment.loyaltyAmount > 0 ? "Welcome-back discount (10%)" : `Advance discount (${payment.discountPercent || 0}%)`}
                    value={`−${formatPkr(payment.discountAmount)}`}
                    color={c.success}
                  />
                ) : null}
                {payment.creditsUsed > 0 ? (
                  <Line label={payment.creditsRefunded ? "Game credits (given back)" : "Game credits"} value={`−${formatPkr(payment.creditsUsed)}`} color={c.scheme === "dark" ? "#fcd34d" : "#b45309"} />
                ) : null}
                <Line label="Delivery" value={order.shipping?.fee ? formatPkr(order.shipping.fee) : "Free"} />
                {payment.method ? <Line label="Payment" value={paymentLabel(payment)} /> : null}
                {payment.advanceAmount > 0 ? (
                  <>
                    <Line label="Paid / due now" value={formatPkr(payment.advanceAmount)} color={c.success} strong />
                    {payment.balanceAmount > 0 ? <Line label="On delivery" value={formatPkr(payment.balanceAmount)} /> : null}
                  </>
                ) : null}
                <View style={[styles.totalRow, { borderTopColor: c.line }]}>
                  <Text style={[type.sectionTitle, { fontSize: 17, color: c.ink }]}>Total</Text>
                  <Text style={[type.priceLg, { fontSize: 22, color: c.brand }]}>{formatPkr(order.total)}</Text>
                </View>
              </View>
            </Card>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <ActionButton
                label="Track order"
                icon={PackageSearch}
                variant="ghost"
                size="md"
                style={{ flex: 1 }}
                onPress={() => router.push({ pathname: "/track", params: { order: order.orderNumber, ...(phone ? { phone } : {}) } })}
              />
              <ActionButton label="Keep shopping" size="md" style={{ flex: 1 }} onPress={() => router.push("/(tabs)/shop")} />
            </View>
            <ActionButton
              label="Ask about this order"
              icon={MessageCircle}
              variant="ghost"
              size="md"
              onPress={() => Linking.openURL(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi Masti Mall! About my order ${order.orderNumber}`)}`)}
            />
            {query.isError && fromHistory ? <Notice text="Showing saved details. Pull down to refresh." kind="info" /> : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cardHead: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16, borderBottomWidth: 1 },
  section: { padding: 16, borderBottomWidth: 1 },
  bagIcon: { width: 52, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", borderTopWidth: 1, paddingTop: 10, marginTop: 4 },
});
