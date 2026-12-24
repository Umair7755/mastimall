import { useState } from "react";
import { Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "../../components/glyphs";
import { iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { useWishlist } from "../../store/wishlist";
import { useAuth } from "../../store/auth";
import { formatPkr } from "../../lib/format";
import { Skeleton, Tap } from "../../components/ui";
import { ThemeSegment } from "../../components/ThemeToggle";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { ActionButton, AvatarEditor, Card, CardTitle, ConfirmSheet, Notice, OrderCard, UserAvatar } from "../../components/account/kit";
import {
  ACTIVE_STATUSES,
  deleteMyAccount,
  firstName,
  orderDate,
  pickAndSaveAvatar,
  prettyPhone,
  saveAvatar,
  signOutEverywhere,
  useCredits,
  useMe,
  useMyOrders,
  useWelcomeReward,
} from "../../lib/account";

// Phosphor icons (duotone) with lucide-style props.
const Coins = iconFor("coinStack");
const Gamepad2 = iconFor("game");
const Gift = iconFor("gift");
const Heart = iconFor("heart");
const History = iconFor("history");
const KeyRound = iconFor("key");
const LogOut = iconFor("signOut");
const MessageCircle = iconFor("whatsapp");
const Package = iconFor("package");
const Palette = iconFor("palette");
const ShieldCheck = iconFor("shield");
const LifeBuoy = iconFor("help");
const Trash2 = iconFor("trash");
const UserRoundPen = iconFor("userGear");
const Truck = iconFor("truck");
const Star = iconFor("star");

const WHATSAPP = "923234008282";

function Row({ icon: Icon, label, hint, onPress, tone, iconColor, last }) {
  const { c } = useTheme();
  return (
    <Tap onPress={onPress} scaleTo={0.985} style={[styles.row, last ? null : { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <View style={[styles.rowIcon, { backgroundColor: tone || c.sunken }]}>
        <Icon size={18} color={iconColor || c.ink} strokeWidth={2.1} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[type.cardTitle, { fontSize: 14.5, lineHeight: 19, color: c.ink }]}>{label}</Text>
        {hint ? (
          <Text numberOfLines={1} style={[type.caption, { color: c.muted, marginTop: 1 }]}>
            {hint}
          </Text>
        ) : null}
      </View>
      <ChevronRight size={18} color={c.muted} />
    </Tap>
  );
}

function Stat({ value, label }) {
  return (
    <View style={styles.stat}>
      <Text style={[type.price, { fontSize: 17, lineHeight: 22, color: "#fff" }]}>{value}</Text>
      <Text style={[type.caption, { color: "rgba(255,255,255,0.78)" }]}>{label}</Text>
    </View>
  );
}

function heroColors(isDark) {
  return isDark ? ["#1e1b5c", "#2c2585", "#3b2f9e"] : ["#3a2fb8", "#5b4cf0", "#7b61ff"];
}

function SignedOutHero() {
  const { radius, isDark } = useTheme();
  return (
    <LinearGradient colors={heroColors(isDark)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { borderRadius: radius.xl }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <UserAvatar user={null} size={58} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[type.sectionTitle, { color: "#fff" }]}>Hello, Masti friend!</Text>
          <Text style={[type.body, { fontSize: 13, lineHeight: 18, color: "rgba(255,255,255,0.82)" }]}>
            Sign in to see orders, rewards and saved details.
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
        <ActionButton label="Sign in" variant="sun" size="md" onPress={() => router.push("/sign-in")} style={{ flex: 1 }} />
        <Tap onPress={() => router.push("/sign-in?mode=register")} style={[styles.glassButton, { flex: 1 }]}>
          <Text style={[type.buttonSm, { color: "#fff" }]}>Create account</Text>
        </Tap>
      </View>
    </LinearGradient>
  );
}

function SignedInHero({ user, orders, credits }) {
  const { radius, isDark } = useTheme();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const uploaded = String(user?.avatar || "").startsWith("data:");
  const active = orders ? orders.filter((order) => ACTIVE_STATUSES.has(order.status)).length : null;

  async function run(task) {
    setBusy(true);
    setProblem("");
    try {
      await task();
    } catch (err) {
      setProblem(err.message || "Could not save the photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <LinearGradient colors={heroColors(isDark)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { borderRadius: radius.xl }]}>
      <View style={styles.heroGlow} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ alignItems: "center", gap: 6 }}>
          <AvatarEditor user={user} size={66} busy={busy} onPress={() => run(pickAndSaveAvatar)} />
          {uploaded ? (
            <Tap onPress={() => run(() => saveAvatar(""))} haptic={false} hitSlop={8}>
              <Text style={[type.caption, { fontSize: 11, color: "rgba(255,255,255,0.8)" }]}>Remove</Text>
            </Tap>
          ) : null}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.badge, { color: "#fbbf24", letterSpacing: 1.2 }]}>YOUR ACCOUNT</Text>
          <Text numberOfLines={1} style={[type.sectionTitle, { fontSize: 20, lineHeight: 25, color: "#fff", marginTop: 2 }]}>
            Welcome {firstName(user?.name)}
          </Text>
          {user?.email ? (
            <Text numberOfLines={1} style={[type.caption, { fontSize: 12.5, color: "rgba(255,255,255,0.8)" }]}>
              {user.email}
            </Text>
          ) : null}
          {user?.phone ? (
            <Text numberOfLines={1} style={[type.caption, { fontSize: 12.5, color: "rgba(255,255,255,0.8)" }]}>
              {prettyPhone(user.phone)}
            </Text>
          ) : null}
        </View>
      </View>
      {problem ? <Text style={[type.caption, { color: "#fecdd3", marginTop: 8 }]}>{problem}</Text> : null}
      <View style={styles.statsRow}>
        <Stat value={orders ? orders.length : "…"} label="Orders" />
        <View style={styles.statDivider} />
        <Stat value={active ?? "…"} label="In progress" />
        <View style={styles.statDivider} />
        <Stat value={credits ? formatPkr(credits.balance) : "—"} label="Credits" />
      </View>
    </LinearGradient>
  );
}

/** Big, labelled shortcuts so first-time shoppers see what Account holds. */
function QuickActions({ signedIn, activeCount }) {
  const { c, fonts, isDark } = useTheme();
  const tiles = [
    { key: "orders", Icon: History, label: "My orders", hint: activeCount ? `${activeCount} on the way` : "History", bg: isDark ? "rgba(124,108,255,0.18)" : "#eef2ff", fg: isDark ? "#a5b4fc" : "#4f46e5", href: signedIn ? "/account/orders" : "/sign-in" },
    { key: "track", Icon: Truck, label: "Track order", hint: "No login", bg: isDark ? "rgba(14,165,233,0.16)" : "#e0f2fe", fg: isDark ? "#7dd3fc" : "#0284c7", href: "/track" },
    { key: "reviews", Icon: Star, label: "Reviews", hint: "Read & write", bg: isDark ? "rgba(251,191,36,0.16)" : "#fef3c7", fg: isDark ? "#fcd34d" : "#b45309", href: "/reviews" },
    { key: "play", Icon: Gamepad2, label: "Play & earn", hint: "Win credits", bg: isDark ? "rgba(236,72,153,0.16)" : "#fce7f3", fg: isDark ? "#f9a8d4" : "#db2777", href: "/play" },
  ];
  return (
    <View style={styles.quick}>
      {tiles.map(({ key, Icon, label, hint, bg, fg, href }) => (
        <Tap key={key} onPress={() => router.push(href)} scaleTo={0.95} style={[styles.quickTile, { backgroundColor: c.surface, borderColor: c.line }]} accessibilityRole="button" accessibilityLabel={label}>
          <View style={[styles.quickIcon, { backgroundColor: bg }]}>
            <Icon size={24} color={fg} />
          </View>
          <Text numberOfLines={1} style={{ fontFamily: fonts.bodyHeavy, fontSize: 12.5, color: c.ink, marginTop: 7 }}>{label}</Text>
          <Text numberOfLines={1} style={{ fontFamily: fonts.bodySemi, fontSize: 10.5, color: c.muted }}>{hint}</Text>
        </Tap>
      ))}
    </View>
  );
}

function RewardCard({ reward }) {
  const { c, isDark } = useTheme();
  const until = new Date(reward.expiresAt).toLocaleDateString("en-PK", { day: "numeric", month: "long", timeZone: "Asia/Karachi" });
  return (
    <LinearGradient
      colors={isDark ? ["#2e2913", "#1d2244"] : ["#fff8e6", "#ffffff", "#ecfdf5"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.reward, { borderColor: isDark ? "#4a3f17" : "#f5d48a" }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: c.sun, width: 44, height: 44, borderRadius: 14 }]}>
        <Gift size={22} color="#17171c" strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[type.badge, { color: isDark ? "#fcd34d" : "#b45309", letterSpacing: 1 }]}>WELCOME-BACK REWARD</Text>
        <Text style={[type.cardTitle, { fontSize: 15.5, lineHeight: 21, color: c.ink, marginTop: 2 }]}>{reward.percent}% off your next order</Text>
        <Text style={[type.caption, { color: c.muted, marginTop: 2 }]}>
          Up to {formatPkr(reward.maxAmount)} with the same phone at checkout · until {until}
        </Text>
      </View>
    </LinearGradient>
  );
}

function CreditsCard({ credits }) {
  const { c, isDark } = useTheme();
  return (
    <Tap onPress={() => router.push("/play")} scaleTo={0.98}>
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
        <View style={[styles.rowIcon, { backgroundColor: isDark ? "rgba(251,191,36,0.16)" : "#fde68a", width: 44, height: 44, borderRadius: 14 }]}>
          <Coins size={21} color={isDark ? "#fcd34d" : "#92400e"} strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.badge, { color: isDark ? "#fcd34d" : "#b45309", letterSpacing: 1 }]}>GAME CREDITS</Text>
          <Text style={[type.priceLg, { fontSize: 19, lineHeight: 24, color: c.ink }]}>{formatPkr(credits.balance)}</Text>
          <Text numberOfLines={1} style={[type.caption, { color: c.muted }]}>
            This month {formatPkr(credits.monthEarned ?? 0)} of {formatPkr(credits.settings?.monthlyCap ?? 200)} · use at checkout
          </Text>
        </View>
        <View style={[styles.playPill, { backgroundColor: isDark ? "#5b4cf0" : c.brand }]}>
          <Gamepad2 size={15} color="#fff" />
          <Text style={[type.buttonSm, { color: "#fff" }]}>Play</Text>
        </View>
      </Card>
    </Tap>
  );
}

function RecentOrders({ orders, loading, user }) {
  const { c } = useTheme();
  const list = orders || [];
  const open = (order) => router.push({ pathname: "/order/[orderNumber]", params: { orderNumber: order.orderNumber, ...(user?.phone ? { phone: user.phone } : {}) } });
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
        <View>
          <Text style={[type.sectionTitle, { color: c.ink }]}>Your orders</Text>
          <Text style={[type.caption, { color: c.muted }]}>
            {loading ? "Loading…" : list.length ? `${list.length} order${list.length === 1 ? "" : "s"} · last ${orderDate(list[0].createdAt)}` : "No orders yet"}
          </Text>
        </View>
        {list.length > 3 ? (
          <Tap onPress={() => router.push("/account/orders")} haptic={false} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 4 }}>
            <Text style={[type.label, { color: c.brand }]}>See all</Text>
            <ChevronRight size={15} color={c.brand} />
          </Tap>
        ) : null}
      </View>
      {loading ? (
        <>
          <Skeleton style={{ height: 80, borderRadius: 18 }} />
          <Skeleton style={{ height: 80, borderRadius: 18 }} />
        </>
      ) : list.length ? (
        list.slice(0, 3).map((order) => <OrderCard key={order.orderNumber} order={order} onPress={() => open(order)} />)
      ) : (
        <Card style={{ alignItems: "center", gap: 6, paddingVertical: 22 }}>
          <View style={[styles.rowIcon, { backgroundColor: c.brandSoft, width: 46, height: 46, borderRadius: 16 }]}>
            <Package size={22} color={c.brand} />
          </View>
          <Text style={[type.cardTitle, { fontSize: 15, color: c.ink }]}>No orders yet</Text>
          <Text style={[type.caption, { color: c.muted, textAlign: "center" }]}>Orders you place show up here with live status.</Text>
          <ActionButton label="Start shopping" size="md" onPress={() => router.push("/(tabs)/shop")} style={{ marginTop: 8, minWidth: 180 }} />
        </Card>
      )}
    </View>
  );
}

export default function AccountScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const wishCount = useWishlist((state) => state.items.length);
  const token = useAuth((state) => state.token);
  const user = useAuth((state) => state.user);
  const me = useMe();
  const ordersQuery = useMyOrders();
  const creditsQuery = useCredits();
  const orders = ordersQuery.data;
  const reward = useWelcomeReward(orders, user?.phone).data;
  const credits = creditsQuery.data;
  const [leaving, setLeaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const signedIn = Boolean(token && user);

  async function refresh() {
    setRefreshing(true);
    await Promise.allSettled([me.refetch(), ordersQuery.refetch(), creditsQuery.refetch()]);
    setRefreshing(false);
  }

  async function signOut() {
    setLeaving(true);
    await signOutEverywhere(queryClient);
    setLeaving(false);
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteMyAccount(queryClient);
      setDeleteOpen(false);
    } catch (err) {
      setDeleteError(err.message || "Could not delete the account. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: c.canvas }}
        contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: TAB_BAR_SPACE + insets.bottom, paddingHorizontal: 16, gap: 16, width: "100%", maxWidth: 640, alignSelf: "center" }}
        showsVerticalScrollIndicator={false}
        refreshControl={signedIn ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.brand} colors={[c.brand]} /> : undefined}
      >
        <Text style={[type.screenTitle, { color: c.ink, paddingHorizontal: 4 }]}>Account</Text>

        {signedIn ? <SignedInHero user={user} orders={orders} credits={credits} /> : <SignedOutHero />}

        <QuickActions signedIn={signedIn} activeCount={orders ? orders.filter((order) => ACTIVE_STATUSES.has(order.status)).length : 0} />

        {signedIn && reward ? <RewardCard reward={reward} /> : null}
        {signedIn && credits ? <CreditsCard credits={credits} /> : null}

        {signedIn && user.hasPassword === false ? (
          <Tap onPress={() => router.push("/account/profile")} scaleTo={0.98}>
            <Card style={{ borderStyle: "dashed", borderColor: c.brand, backgroundColor: c.brandSoft, padding: 14 }}>
              <CardTitle
                icon={KeyRound}
                tone={c.surface}
                title="Set a password"
                hint="Your account was made with your order. Add a password to sign in on other phones."
                right={<ChevronRight size={18} color={c.brand} />}
              />
            </Card>
          </Tap>
        ) : null}

        {signedIn ? <RecentOrders orders={orders} loading={ordersQuery.isLoading} user={user} /> : null}
        {signedIn && ordersQuery.isError ? <Notice text={ordersQuery.error?.message} /> : null}

        <Card padded={false} style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
          {signedIn ? (
            <>
              <Row icon={UserRoundPen} label="Profile & password" hint="Name, phone for deliveries" tone={c.brandSoft} iconColor={c.brand} onPress={() => router.push("/account/profile")} />
              <Row icon={History} label="Order history" hint={orders?.length ? `${orders.length} orders` : "All your orders"} tone={c.accentSoft} onPress={() => router.push("/account/orders")} />
            </>
          ) : null}
          <Row icon={Heart} label="Wishlist" hint={wishCount ? `${wishCount} saved` : "Save toys for later"} tone={c.saleSoft} iconColor={c.sale} onPress={() => router.push("/wishlist")} />
          <Row icon={Package} label="Track an order" hint="Order number + phone" tone={c.brandSoft} iconColor={c.brand} onPress={() => router.push("/track")} />
          <Row icon={MessageCircle} label="Chat on WhatsApp" hint="We reply fast" tone={c.successSoft} iconColor={c.success} onPress={() => Linking.openURL(`https://wa.me/${WHATSAPP}`)} />
          <Row icon={LifeBuoy} label="Help & support" hint="Questions, delivery, payments" tone={c.accentSoft} iconColor={c.scheme === "dark" ? "#fcd34d" : "#b45309"} onPress={() => router.push("/help")} />
          <Row icon={ShieldCheck} label="Returns & policies" tone={c.sunken} last onPress={() => router.push("/pages/returns")} />
        </Card>

        <Card>
          <View style={{ marginBottom: 12 }}>
            <CardTitle icon={Palette} title="Appearance" hint={"Auto follows your phone's setting"} tone={c.accentSoft} iconColor={c.scheme === "dark" ? "#fcd34d" : "#b45309"} />
          </View>
          <ThemeSegment />
        </Card>

        {signedIn ? (
          <View style={{ gap: 10 }}>
            <ActionButton label="Sign out" icon={LogOut} variant="ghost" busy={leaving} onPress={signOut} />
            <Tap onPress={() => { setDeleteError(""); setDeleteOpen(true); }} haptic={false} style={{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6 }}>
              <Trash2 size={14} color={c.sale} />
              <Text style={[type.label, { color: c.sale }]}>Delete my account</Text>
            </Tap>
          </View>
        ) : null}

        <Text style={[type.caption, { color: c.muted, textAlign: "center" }]}>Masti Mall · Many Moods, One Mall</Text>
      </ScrollView>

      <ConfirmSheet
        visible={deleteOpen}
        title="Delete your account?"
        text="This removes your profile, saved details, wishlist and game credits for good. Orders you placed stay with the shop for delivery and records. This can't be undone."
        confirmLabel="Delete account"
        danger
        busy={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onClose={() => setDeleteOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 18, overflow: "hidden" },
  heroGlow: { position: "absolute", right: -40, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: "rgba(255,255,255,0.08)" },
  glassButton: { height: 44, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.28)" },
  statsRow: { flexDirection: "row", alignItems: "center", marginTop: 16, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 16, paddingVertical: 10 },
  stat: { flex: 1, alignItems: "center", gap: 1 },
  statDivider: { width: 1, height: 28, backgroundColor: "rgba(255,255,255,0.2)" },
  reward: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 18, borderWidth: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  quick: { flexDirection: "row", gap: 8 },
  quickTile: { flex: 1, alignItems: "center", paddingVertical: 12, paddingHorizontal: 4, borderRadius: 18, borderWidth: 1 },
  quickIcon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  playPill: { flexDirection: "row", alignItems: "center", gap: 5, height: 36, paddingHorizontal: 12, borderRadius: 999 },
});
