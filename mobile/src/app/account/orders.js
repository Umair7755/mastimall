import { useState } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Redirect, router } from "expo-router";
import { iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { useAuth } from "../../store/auth";
import { Chip, EmptyState, IconButton, Skeleton } from "../../components/ui";
import { Notice, OrderCard, ScreenHeader } from "../../components/account/kit";
import { ACTIVE_STATUSES, useMyOrders } from "../../lib/account";

// Phosphor icons (duotone) with lucide-style props.
const PackageSearch = iconFor("search");

const FILTERS = [
  { id: "all", label: "All" },
  { id: "active", label: "In progress" },
  { id: "delivered", label: "Delivered" },
  { id: "closed", label: "Cancelled" },
];

function matches(order, filter) {
  if (filter === "active") return ACTIVE_STATUSES.has(order.status);
  if (filter === "delivered") return order.status === "delivered";
  if (filter === "closed") return order.status === "cancelled" || order.status === "returned";
  return true;
}

export default function OrdersScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const token = useAuth((state) => state.token);
  const user = useAuth((state) => state.user);
  const query = useMyOrders();
  const [filter, setFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  if (!token) return <Redirect href="/sign-in" />;

  const orders = (query.data || []).filter((order) => matches(order, filter));

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScreenHeader
        title="Order history"
        subtitle={query.data ? `${query.data.length} order${query.data.length === 1 ? "" : "s"}` : "Loading…"}
        right={<IconButton icon={PackageSearch} label="Track an order" onPress={() => router.push("/track")} />}
      />
      <FlatList
        data={query.isLoading ? [] : orders}
        keyExtractor={(order) => order.orderNumber}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32, gap: 10, width: "100%", maxWidth: 640, alignSelf: "center" }}
        refreshControl={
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
        }
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 2 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {FILTERS.map((item) => (
                <Chip key={item.id} label={item.label} active={filter === item.id} onPress={() => setFilter(item.id)} />
              ))}
            </View>
            {query.isError ? <Notice text={query.error?.message} /> : null}
            {query.isLoading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 80, borderRadius: 18 }} />) : null}
          </View>
        }
        renderItem={({ item }) => (
          <OrderCard
            order={item}
            onPress={() => router.push({ pathname: "/order/[orderNumber]", params: { orderNumber: item.orderNumber, ...(user?.phone ? { phone: user.phone } : {}) } })}
          />
        )}
        ListEmptyComponent={
          query.isLoading ? null : filter === "all" ? (
            <EmptyState emoji="📦" title="No orders yet" text="Orders you place show up here with live status." action="Start shopping" onAction={() => router.push("/(tabs)/shop")} />
          ) : (
            <Text style={[type.body, { color: c.muted, textAlign: "center", paddingVertical: 40 }]}>No orders here.</Text>
          )
        }
      />
    </View>
  );
}
