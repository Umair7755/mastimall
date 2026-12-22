import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { useSession } from "../../lib/session";
import { useRewards } from "../../lib/storeQueries";
import { appHrefFromSite, formatPkr } from "../../lib/format";
import { GAMES } from "../../components/games/rules";
import { GameWebView } from "../../components/games/GameWebView";
import { useGameProgress } from "../../components/games/progress";
import { Coin } from "../../components/games/Coin";
import { StackHeader, goBack } from "../../components/StackHeader";
import { EmptyState, Tap } from "../../components/ui";

export default function GameScreen() {
  const { game: slug } = useLocalSearchParams();
  const { c } = useTheme();
  const game = GAMES[slug];
  const { token } = useSession();
  const rewards = useRewards(token);
  const progress = useGameProgress((state) => state.cleared);
  const merge = useGameProgress((state) => state.merge);

  if (!game) {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas }}>
        <StackHeader title="Games" fallback="/play" />
        <EmptyState emoji="🎮" title="Game not found" text="Pick one of our games instead." action="All games" onAction={() => router.replace("/play")} />
      </View>
    );
  }

  function onLeave(path) {
    if (path === "/play" || path.startsWith("/play?")) return goBack("/play");
    if (path.startsWith("/account")) return router.push(`/sign-in?next=/play/${game.slug}`);
    if (path.startsWith("/play/")) return router.replace(`/play/${path.split("/")[2]}`);
    router.push(appHrefFromSite(path));
  }

  const balance = rewards.summary?.balance;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StackHeader
        title={game.title}
        subtitle={`${game.stages} stages · win ${formatPkr(rewards.settings.perStage)} per stage`}
        fallback="/play"
        right={
          rewards.status === "ready" ? (
            <Tap onPress={() => goBack("/play")} style={[styles.wallet, { backgroundColor: c.accentSoft }]}>
              <Coin size={22} />
              <Text style={[type.price, { fontSize: 14, color: c.ink }]}>{formatPkr(balance || 0)}</Text>
            </Tap>
          ) : (
            <Tap onPress={() => router.push(`/sign-in?next=/play/${game.slug}`)} style={[styles.wallet, { backgroundColor: c.brandSoft }]}>
              <Text style={[type.buttonSm, { color: c.brand }]}>Sign in to earn</Text>
            </Tap>
          )
        }
      />
      <GameWebView slug={game.slug} token={token} progress={progress} onProgress={merge} onLeave={onLeave} />
    </View>
  );
}

const styles = StyleSheet.create({
  wallet: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 12, borderRadius: 19 },
});
