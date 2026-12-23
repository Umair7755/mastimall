import { useCallback, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { iconFor } from "../../components/icons";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { useSession } from "../../lib/session";
import { useRewards } from "../../lib/storeQueries";
import { formatPkr } from "../../lib/format";
import { GAME_LIST } from "../../components/games/rules";
import { GameArt } from "../../components/games/GameArt";
import { useGameProgress } from "../../components/games/progress";
import { Coin, Floaty } from "../../components/games/Coin";
import { IconButton, Skeleton, Tap } from "../../components/ui";
import { goBack } from "../../components/StackHeader";

// Phosphor icons (see components/icons.js), lucide-style props.
const ArrowLeft = iconFor("arrowLeft", "bold");
const ArrowRight = iconFor("arrowRight", "bold");
const Check = iconFor("check", "bold");
const Clock = iconFor("clock");
const Coins = iconFor("coinStack");
const Gamepad2 = iconFor("game");
const Gift = iconFor("gift");
const Play = iconFor("play", "fill");
const ShoppingBag = iconFor("bag");
const Sparkles = iconFor("sparkle", "fill");
const Trophy = iconFor("trophy");

/** History rows keep their game name, including Tank Blast (retired). */
const GAME_NAMES = {
  run: "Masti Run",
  plane: "Sky Patrol",
  tank: "Tank Blast",
};

const STARS = [
  [6, 18, 2],
  [14, 62, 1.5],
  [22, 30, 1],
  [31, 80, 2],
  [44, 12, 1.5],
  [52, 70, 1],
  [63, 26, 2],
  [72, 84, 1.5],
  [80, 14, 1],
  [88, 52, 2],
  [94, 76, 1],
  [38, 46, 1],
];

export default function PlayHub() {
  const { c, shadow, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { token } = useSession();
  const rewards = useRewards(token);
  const cleared = useGameProgress((state) => state.cleared);
  const [refreshing, setRefreshing] = useState(false);
  const { settings, refresh } = rewards;
  const stagesForCap = Math.max(
    1,
    Math.ceil(settings.dailyCap / Math.max(1, settings.perStage)),
  );

  // Coming back from a game: show the new coins.
  useFocusEffect(
    useCallback(() => {
      refresh().catch(() => null);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh().catch(() => null);
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={{ paddingBottom: 40 + insets.bottom }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#fff"
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Hero */}
      <LinearGradient
        colors={["#6d28d9", "#312e81", "#1e1b4b"]}
        locations={[0, 0.5, 1]}
        style={[styles.hero, { paddingTop: insets.top + 8 }]}
      >
        {STARS.map(([left, top, r]) => (
          <View
            key={`${left}-${top}`}
            style={[
              styles.star,
              {
                left: `${left}%`,
                top: `${top}%`,
                width: r * 2,
                height: r * 2,
                borderRadius: r,
              },
            ]}
          />
        ))}
        <Floaty style={[styles.coin, { left: "6%", top: "60%" }]}>
          <Coin size={28} />
        </Floaty>
        <Floaty
          style={[styles.coin, { right: "7%", top: "30%" }]}
          delay={500}
          distance={10}
        >
          <Coin size={34} />
        </Floaty>
        <Floaty style={[styles.coin, { right: "5%", top: "84%" }]} delay={900}>
          <Coin size={20} />
        </Floaty>

        <View style={styles.heroTop}>
          <IconButton
            icon={ArrowLeft}
            label="Back"
            tone="glass"
            onPress={() => goBack()}
          />
        </View>
        <View style={styles.heroBody}>
          <View style={styles.eyebrow}>
            <Gamepad2 size={13} color="#fde68a" strokeWidth={2.4} />
            <Text
              style={[type.badge, { letterSpacing: 1.6, color: "#fde68a" }]}
            >
              MASTI ARCADE
            </Text>
          </View>
          <Text
            style={[
              type.screenTitle,
              {
                fontSize: 38,
                lineHeight: 44,
                color: "#fff",
                marginTop: 10,
                textAlign: "center",
              },
            ]}
          >
            Play & <Text style={{ color: "#fcd34d" }}>Earn</Text>
          </Text>
          <Text
            style={[
              type.body,
              {
                fontSize: 15,
                color: "rgba(255,255,255,0.86)",
                marginTop: 4,
                textAlign: "center",
                maxWidth: 320,
              },
            ]}
          >
            Clear a stage, win{" "}
            <Text style={{ color: "#fde68a", fontFamily: "Nunito_700Bold" }}>
              {formatPkr(settings.perStage)}
            </Text>{" "}
            credit. Spend your coins on real toys!
          </Text>
          <View style={styles.heroButtons}>
            {GAME_LIST.map((game) => (
              <Tap
                key={game.slug}
                onPress={() => router.push(`/play/${game.slug}`)}
                haptic="medium"
              >
                <LinearGradient
                  colors={[game.tone.from, game.tone.to]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.heroBtn}
                >
                  <Play size={15} color="#fff" fill="#fff" />
                  <Text style={[type.button, { color: "#fff" }]}>
                    {game.title}
                  </Text>
                </LinearGradient>
              </Tap>
            ))}
          </View>
        </View>
      </LinearGradient>

      <View style={styles.body}>
        <View style={{ marginTop: -44 }}>
          <Wallet rewards={rewards} stagesForCap={stagesForCap} />
        </View>

        <Text style={[type.sectionTitle, styles.h2, { color: c.ink }]}>
          Pick your game
        </Text>
        <View style={{ gap: 14 }}>
          {GAME_LIST.map((game) => (
            <GameCard
              key={game.slug}
              game={game}
              cleared={cleared[game.slug] || 0}
              paid={(rewards.summary?.clearedToday || [])
                .filter((row) => row.game === game.slug)
                .map((row) => row.stage)}
            />
          ))}
        </View>

        <Text style={[type.sectionTitle, styles.h2, { color: c.ink }]}>
          How it works
        </Text>
        <View style={{ gap: 10 }}>
          {[
            [
              Gamepad2,
              "Play a stage",
              "Pick Masti Run or Sky Patrol and reach the target before the clock or your 3 hearts run out.",
              isDark ? ["#262259", "#b9b0ff"] : ["#e0e7ff", "#4338ca"],
            ],
            [
              Coins,
              `Win ${formatPkr(settings.perStage)}`,
              `Each stage pays once a day: up to ${formatPkr(settings.dailyCap)} a day and ${formatPkr(settings.monthlyCap)} a month. Sign in so we can save your coins.`,
              isDark ? ["#3a2e10", "#fcd34d"] : ["#fef3c7", "#b45309"],
            ],
            [
              ShoppingBag,
              "Save on toys",
              `At checkout, credits pay up to ${settings.maxPercent}% of an order of ${formatPkr(settings.minOrder)} or more.`,
              isDark ? ["#0e2e25", "#6ee7b7"] : ["#d1fae5", "#047857"],
            ],
          ].map(([Icon, title, text, [bg, fg]], i) => (
            <View
              key={title}
              style={[
                styles.step,
                { backgroundColor: c.surface, borderColor: c.line },
                shadow(1),
              ]}
            >
              <Text style={[styles.stepNo, { color: c.ink }]}>{i + 1}</Text>
              <View style={[styles.stepIcon, { backgroundColor: bg }]}>
                <Icon size={22} color={fg} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    type.cardTitle,
                    { fontSize: 15, lineHeight: 20, color: c.ink },
                  ]}
                >
                  {title}
                </Text>
                <Text
                  style={[
                    type.body,
                    {
                      fontSize: 13,
                      lineHeight: 18,
                      color: c.muted,
                      marginTop: 2,
                    },
                  ]}
                >
                  {text}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {rewards.status === "ready" && rewards.summary?.history?.length ? (
          <History rows={rewards.summary.history} />
        ) : null}

        <View
          style={[
            styles.small,
            { backgroundColor: c.surface, borderColor: c.line },
          ]}
        >
          <Text
            style={[
              type.body,
              { fontSize: 12.5, lineHeight: 18, color: c.muted },
            ]}
          >
            <Text style={{ fontFamily: "Nunito_700Bold", color: c.ink }}>
              The small print, for parents:{" "}
            </Text>
            credits are store credit, not cash. A child can win up to{" "}
            {formatPkr(settings.monthlyCap)} a month (one limit per phone
            number). Credits last {settings.expiryDays} days, can pay up to{" "}
            {settings.maxPercent}% of the products in an order of{" "}
            {formatPkr(settings.minOrder)} or more, and come back if an order is
            cancelled. One account per child please. No ads.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

function Wallet({ rewards, stagesForCap }) {
  const { c, shadow, isDark } = useTheme();
  const { settings } = rewards;
  if (rewards.status === "loading")
    return <Skeleton style={{ height: 148, borderRadius: 26 }} />;

  if (rewards.status === "unavailable") {
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: c.surface,
            borderColor: c.line,
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
          },
          shadow(2),
        ]}
      >
        <View style={[styles.bigIcon, { backgroundColor: c.sunken }]}>
          <Coins size={26} color={c.muted} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[type.cardTitle, { fontSize: 15, color: c.ink }]}>
            Coins are taking a short break
          </Text>
          <Text
            style={[
              type.body,
              { fontSize: 13, lineHeight: 18, color: c.muted },
            ]}
          >
            You are signed in. The games work, and your credits will show here
            again soon.
          </Text>
        </View>
      </View>
    );
  }

  if (rewards.status !== "ready") {
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: isDark ? "#1f1a0e" : "#fffbeb",
            borderColor: isDark ? "#4a3b12" : "#fde68a",
          },
          shadow(2),
        ]}
      >
        <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
          <View style={[styles.bigIcon, styles.sunIcon]}>
            <Gift size={26} color="#451a03" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.sectionTitle, { color: c.ink }]}>
              Save your coins
            </Text>
            <Text
              style={[
                type.body,
                { fontSize: 13, lineHeight: 18, color: c.muted, marginTop: 2 },
              ]}
            >
              Anyone can play. Sign in so every {formatPkr(settings.perStage)}{" "}
              you win is kept for your next toy.
            </Text>
          </View>
        </View>
        <Tap
          onPress={() => router.push("/sign-in?next=/play")}
          haptic="medium"
          style={[
            styles.signIn,
            { backgroundColor: isDark ? "#4f46e5" : "#5b4cf0" },
          ]}
        >
          <Text style={[type.button, { color: "#fff" }]}>Sign in to earn</Text>
          <ArrowRight size={17} color="#fff" strokeWidth={2.4} />
        </Tap>
      </View>
    );
  }

  const {
    balance = 0,
    todayEarned = 0,
    expiringSoon = 0,
  } = rewards.summary || {};
  const monthEarned = rewards.summary?.monthEarned ?? 0;
  const monthFull = monthEarned >= settings.monthlyCap;
  const monthPercent = Math.min(
    100,
    Math.round((monthEarned / Math.max(1, settings.monthlyCap)) * 100),
  );
  const coinsToday = Math.min(
    stagesForCap,
    Math.floor(todayEarned / Math.max(1, settings.perStage)),
  );

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.line, gap: 14 },
        shadow(3),
      ]}
    >
      <LinearGradient
        colors={["#fcd34d", "#fbbf24"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.balance}
      >
        <Coin size={46} />
        <View style={{ flex: 1 }}>
          <Text
            style={[
              type.badge,
              { letterSpacing: 1.4, color: "rgba(69,26,3,0.75)" },
            ]}
          >
            MY CREDITS
          </Text>
          <Text
            style={[
              type.priceLg,
              { fontSize: 28, lineHeight: 34, color: "#451a03" },
            ]}
          >
            {formatPkr(balance)}
          </Text>
        </View>
        {balance > 0 ? (
          <Tap onPress={() => router.push("/")} style={styles.shopChip}>
            <Text style={[type.buttonSm, { fontSize: 12, color: "#451a03" }]}>
              Shop
            </Text>
            <ArrowRight size={13} color="#451a03" strokeWidth={2.6} />
          </Tap>
        ) : null}
      </LinearGradient>

      <View>
        <View style={styles.rowBetween}>
          <Text style={[type.label, { fontSize: 13.5, color: c.ink }]}>
            Today&apos;s coins
          </Text>
          <Text style={[type.caption, { color: c.muted }]}>
            {formatPkr(todayEarned)} / {formatPkr(settings.dailyCap)}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6, marginTop: 8 }}>
          {Array.from({ length: stagesForCap }, (_, i) => (
            <View
              key={i}
              style={[
                styles.coinSlot,
                i < coinsToday
                  ? { backgroundColor: c.sun }
                  : {
                      backgroundColor: c.sunken,
                      borderWidth: 1,
                      borderColor: c.line,
                    },
              ]}
            >
              {i < coinsToday ? (
                <Check size={16} color="#451a03" strokeWidth={3} />
              ) : (
                <Text style={[type.label, { color: c.muted }]}>
                  +{settings.perStage}
                </Text>
              )}
            </View>
          ))}
        </View>
        <View style={[styles.rowBetween, { marginTop: 12 }]}>
          <Text style={[type.caption, { color: c.ink }]}>This month</Text>
          <Text style={[type.caption, { color: c.muted }]}>
            {formatPkr(monthEarned)} / {formatPkr(settings.monthlyCap)}
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: c.sunken }]}>
          <LinearGradient
            colors={["#8b5cf6", "#ec4899"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              width: `${monthPercent}%`,
              height: "100%",
              borderRadius: 4,
            }}
          />
        </View>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 12,
            marginTop: 10,
          }}
        >
          {monthFull ? (
            <Note
              Icon={Trophy}
              color={c.success}
              text={`This month's ${formatPkr(settings.monthlyCap)} collected! New coins from the 1st.`}
            />
          ) : todayEarned >= settings.dailyCap ? (
            <Note
              Icon={Trophy}
              color={c.success}
              text="All of today's coins collected. See you tomorrow!"
            />
          ) : (
            <Note
              Icon={Sparkles}
              color={c.sunDeep}
              text={`${formatPkr(settings.dailyCap - todayEarned)} more to win today`}
              muted
            />
          )}
          {expiringSoon > 0 ? (
            <Note
              Icon={Clock}
              color={c.sale}
              text={`${formatPkr(expiringSoon)} ends in 7 days`}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Note({ Icon, color, text, muted }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        flexShrink: 1,
      }}
    >
      <Icon size={13} color={color} strokeWidth={2.4} />
      <Text
        style={[
          type.caption,
          { fontSize: 12, color: muted ? c.muted : color, flexShrink: 1 },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

function GameCard({ game, cleared, paid }) {
  const label =
    cleared >= game.stages
      ? "Play again"
      : cleared > 0
        ? `Continue · stage ${cleared + 1}`
        : "Play now";
  return (
    <Tap
      scaleTo={0.98}
      onPress={() => router.push(`/play/${game.slug}`)}
      haptic="medium"
    >
      <LinearGradient
        colors={[game.tone.from, game.tone.to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gameCard}
      >
        <View style={[styles.blob, { top: -40, right: -30 }]} />
        <View
          style={[
            styles.blob,
            { bottom: -50, left: -40, width: 140, height: 140 },
          ]}
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text
              style={[
                type.badge,
                { letterSpacing: 1.6, color: "rgba(255,255,255,0.8)" },
              ]}
            >
              {game.stages} STAGES
            </Text>
            <Text style={[type.screenTitle, { color: "#fff", marginTop: 2 }]}>
              {game.title}
            </Text>
            <Text
              style={[
                type.body,
                {
                  fontSize: 13.5,
                  lineHeight: 18,
                  color: "rgba(255,255,255,0.9)",
                  marginTop: 2,
                },
              ]}
            >
              {game.tagline}
            </Text>
          </View>
          <Floaty distance={6} duration={1300}>
            <GameArt slug={game.slug} size={88} />
          </Floaty>
        </View>
        <View style={{ flexDirection: "row", gap: 6, marginTop: 14 }}>
          {Array.from({ length: game.stages }, (_, i) => i + 1).map((n) => {
            const done = n <= cleared;
            const next = n === cleared + 1;
            return (
              <View
                key={n}
                style={[
                  styles.stage,
                  done
                    ? { backgroundColor: "#fff" }
                    : next
                      ? {
                          backgroundColor: "rgba(255,255,255,0.28)",
                          borderWidth: 2,
                          borderColor: "#fff",
                        }
                      : { backgroundColor: "rgba(0,0,0,0.16)" },
                ]}
              >
                <Text
                  style={[
                    type.label,
                    {
                      fontSize: 14,
                      color: done
                        ? "#17171c"
                        : next
                          ? "#fff"
                          : "rgba(255,255,255,0.6)",
                    },
                  ]}
                >
                  {n}
                </Text>
                {paid.includes(n) ? (
                  <View style={styles.paid}>
                    <Check size={9} color="#451a03" strokeWidth={3.5} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
        <View style={styles.playBtn}>
          <Play size={16} color={game.tone.ink} fill={game.tone.ink} />
          <Text style={[type.button, { color: game.tone.ink }]}>{label}</Text>
        </View>
      </LinearGradient>
    </Tap>
  );
}

function History({ rows }) {
  const { c, shadow } = useTheme();
  const label = (row) => {
    if (row.kind === "earn")
      return `Won · ${GAME_NAMES[row.game] || "a game"} stage ${row.stage}`;
    if (row.kind === "spend")
      return `Used on order ${row.orderNumber || ""}`.trim();
    return `Returned from order ${row.orderNumber || ""}`.trim();
  };
  return (
    <View>
      <Text style={[type.sectionTitle, styles.h2, { color: c.ink }]}>
        My coin history
      </Text>
      <View
        style={[
          {
            backgroundColor: c.surface,
            borderColor: c.line,
            borderWidth: 1,
            borderRadius: 22,
            overflow: "hidden",
          },
          shadow(1),
        ]}
      >
        {rows.slice(0, 8).map((row, i) => (
          <View
            key={row.id || i}
            style={[
              styles.historyRow,
              i > 0 ? { borderTopWidth: 1, borderColor: c.line } : null,
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[type.cardTitle, { color: c.ink }]}
                numberOfLines={1}
              >
                {label(row)}
              </Text>
              <Text style={[type.caption, { color: c.muted }]}>
                {new Date(row.createdAt).toLocaleDateString("en-PK", {
                  day: "numeric",
                  month: "short",
                })}
              </Text>
            </View>
            <Text
              style={[
                type.price,
                { color: row.kind === "spend" ? c.ink : c.success },
              ]}
            >
              {row.kind === "spend" ? "−" : "+"}
              {formatPkr(row.amount)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: "hidden", paddingBottom: 72 },
  star: { position: "absolute", backgroundColor: "rgba(255,255,255,0.8)" },
  coin: { position: "absolute" },
  heroTop: { paddingHorizontal: 16, flexDirection: "row" },
  heroBody: { alignItems: "center", paddingHorizontal: 20, marginTop: 4 },
  eyebrow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  heroButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
    marginTop: 18,
  },
  heroBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.35)",
  },
  body: {
    paddingHorizontal: 16,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  h2: { marginTop: 26, marginBottom: 12, fontSize: 20, lineHeight: 25 },
  card: { borderRadius: 26, borderWidth: 1, padding: 16 },
  bigIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  sunIcon: {
    backgroundColor: "#fcd34d",
    borderBottomWidth: 4,
    borderColor: "#d97706",
  },
  signIn: {
    marginTop: 14,
    height: 48,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  balance: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 20,
    borderBottomWidth: 5,
    borderColor: "#d97706",
  },
  shopChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 8,
  },
  coinSlot: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  track: { height: 8, borderRadius: 4, overflow: "hidden", marginTop: 5 },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
  },
  stepNo: {
    position: "absolute",
    right: 14,
    top: 0,
    fontSize: 44,
    fontFamily: "Fredoka_600SemiBold",
    opacity: 0.06,
  },
  stepIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  small: { marginTop: 24, padding: 14, borderRadius: 18, borderWidth: 1 },
  gameCard: { borderRadius: 28, padding: 18, overflow: "hidden" },
  blob: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  stage: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  paid: {
    position: "absolute",
    top: -5,
    right: -5,
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: "#fcd34d",
    borderWidth: 2,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  playBtn: {
    marginTop: 14,
    height: 50,
    borderRadius: 16,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderBottomWidth: 4,
    borderColor: "rgba(0,0,0,0.18)",
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
