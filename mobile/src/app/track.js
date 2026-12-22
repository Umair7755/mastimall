import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { iconFor } from "../components/icons";
import { useTheme } from "../theme/ThemeProvider";
import { type } from "../theme/tokens";
import { useAuth } from "../store/auth";
import { Card, OrderCard, OrderStatusTrack, ScreenHeader } from "../components/account/kit";
import { TrackForm } from "../components/account/TrackForm";
import { ACTIVE_STATUSES, useMyOrders } from "../lib/account";

// Phosphor icons (duotone) with lucide-style props.
const PackageSearch = iconFor("search");

export default function TrackScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const user = useAuth((state) => state.user);
  const orders = useMyOrders().data || [];
  const active = orders.filter((order) => ACTIVE_STATUSES.has(order.status)).slice(0, 3);

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScreenHeader title="Track an order" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: insets.bottom + 32, gap: 14, width: "100%", maxWidth: 560, alignSelf: "center" }}
        >
          <Card padded={false} style={{ overflow: "hidden" }}>
            <View style={[styles.head, { backgroundColor: c.brandSoft, borderBottomColor: c.line }]}>
              <View style={[styles.headIcon, { backgroundColor: c.scheme === "dark" ? "#5b4cf0" : c.brand }]}>
                <PackageSearch size={22} color="#fff" strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[type.badge, { color: c.brand, letterSpacing: 1.2 }]}>ORDER TRACKING</Text>
                <Text style={[type.sectionTitle, { fontSize: 20, lineHeight: 25, color: c.ink }]}>Track your toys</Text>
                <Text style={[type.caption, { color: c.muted }]}>Use your order number and checkout phone to see live progress.</Text>
              </View>
            </View>
            <View style={{ padding: 16 }}>
              <TrackForm initialNumber={params.order || ""} initialPhone={params.phone || user?.phone || ""} />
            </View>
          </Card>

          {active.length ? (
            <View style={{ gap: 10 }}>
              <Text style={[type.sectionTitle, { color: c.ink, paddingHorizontal: 2 }]}>On the way to you</Text>
              {active.map((order) => (
                <OrderCard
                  key={order.orderNumber}
                  order={order}
                  onPress={() => router.push({ pathname: "/order/[orderNumber]", params: { orderNumber: order.orderNumber, ...(user?.phone ? { phone: user.phone } : {}) } })}
                />
              ))}
            </View>
          ) : null}

          <OrderStatusTrack preview />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1 },
  headIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
