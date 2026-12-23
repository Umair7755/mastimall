import { useEffect, useMemo, useRef, useState } from "react";
import { AppState, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowCounterClockwise,
  ArrowFatUp,
  CaretLeft,
  CaretRight,
  Heart,
  Lock,
  Pause,
  Play,
  Sparkle,
  SpeakerHigh,
  SpeakerSlash,
  Timer,
  Trophy,
  Vibrate,
} from "phosphor-react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { type } from "../../theme/tokens";
import { useSession } from "../../lib/session";
import { useRewards } from "../../lib/storeQueries";
import { api } from "../../lib/api";
import { formatPkr } from "../../lib/format";
import { GAMES } from "../../components/games/rules";
import { GameBoard } from "../../components/games/GameBoard";
import { createRunCore } from "../../components/games/core/run";
import { createPlaneCore } from "../../components/games/core/plane";
import {
  appSfx,
  loadGameSounds,
  setGameBuzz,
  setGameSound,
} from "../../components/games/sfx";
import { useGameProgress } from "../../components/games/progress";
import { Coin } from "../../components/games/Coin";
import { StackHeader, goBack } from "../../components/StackHeader";
import { EmptyState, Tap } from "../../components/ui";

const CORES = { run: createRunCore, plane: createPlaneCore };
const BOARD_RATIO = 450 / 700;

/**
 * Play & Earn in the app: the games run natively (Skia), from the same core as the website, so stages,
 * targets and clocks match. A signed-in win is sent to the server, which checks it and pays the stage.
 */
export default function GameScreen() {
  const { game: slug } = useLocalSearchParams();
  const game = GAMES[slug];
  if (!game) return <MissingGame />;
  return <Game game={game} />;
}

function MissingGame() {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StackHeader title="Games" fallback="/play" />
      <EmptyState
        emoji="🎮"
        title="Game not found"
        text="Pick one of our games instead."
        action="All games"
        onAction={() => router.replace("/play")}
      />
    </View>
  );
}

function Game({ game }) {
  const slug = game.slug;
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { token } = useSession();
  const rewards = useRewards(token);
  const cleared = useGameProgress((state) => state.cleared[slug] || 0);
  const merge = useGameProgress((state) => state.merge);
  const buzz = useGameProgress((state) => state.buzz !== false);
  const setBuzz = useGameProgress((state) => state.setBuzz);
  const sound = useGameProgress((state) => state.sound !== false);
  const setSound = useGameProgress((state) => state.setSound);

  const nextOpen = Math.min(game.stages, cleared + 1);
  const [picked, setPicked] = useState(null);
  const stage = picked ?? nextOpen;
  const [phase, setPhase] = useState("menu"); // menu | countdown | playing | paused | won | lost
  const [run, setRun] = useState(null); // { key, stage, target }
  const [hits, setHits] = useState(0);
  const [lives, setLives] = useState(3);
  const [count, setCount] = useState(3);
  const [lostBy, setLostBy] = useState("");
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);
  const [core, setCore] = useState(null); // one game core per round
  const hitsRef = useRef(0);
  const runIdRef = useRef(null);

  const signedIn = rewards.status === "ready";
  const offline = rewards.status === "unavailable";
  const settings = rewards.settings;
  const paidToday = useMemo(
    () =>
      new Set(
        (rewards.summary?.clearedToday || [])
          .filter((row) => row.game === slug)
          .map((row) => row.stage),
      ),
    [rewards.summary, slug],
  );
  const leftToday = rewards.summary?.leftToday ?? settings.dailyCap;

  useEffect(() => setGameBuzz(buzz), [buzz]);
  useEffect(() => setGameSound(sound), [sound]);
  useEffect(() => loadGameSounds(), []);

  // Latest sign-in state for the win handler (the round's callbacks are made when it starts).
  const latest = useRef({});
  useEffect(() => {
    latest.current = { signedIn, offline, refresh: rewards.refresh, merge };
  });

  // A stage was won: unlock the next one and ask the server for the coins.
  function finishWin(stageNumber) {
    const {
      signedIn: isIn,
      offline: isOffline,
      refresh,
      merge: unlock,
    } = latest.current;
    unlock?.({ [slug]: stageNumber });
    const runId = runIdRef.current;
    runIdRef.current = null;
    if (isOffline)
      return setResult({
        kind: "error",
        message:
          "Great win! Coins can't be saved right now. Please try again in a little while.",
      });
    if (!isIn) return setResult({ kind: "guest" });
    if (!runId)
      return setResult({
        kind: "error",
        message:
          "We couldn't save this round. Check your internet and play again.",
      });
    api("/games/finish", {
      method: "POST",
      body: JSON.stringify({ runId, hits: hitsRef.current }),
    })
      .then((data) => {
        if (data.awarded > 0) appSfx.coin();
        setResult({
          kind: data.reason,
          amount: data.awarded,
          balance: data.balance,
          todayEarned: data.todayEarned,
          dailyCap: data.dailyCap,
          monthEarned: data.monthEarned,
          monthlyCap: data.monthlyCap,
        });
        refresh?.().catch(() => null);
      })
      .catch((error) => setResult({ kind: "error", message: error.message }));
  }

  // 3, 2, 1, GO
  useEffect(() => {
    if (phase !== "countdown") return undefined;
    const timers = [1, 2, 3].map((step) =>
      setTimeout(() => {
        if (step < 3) {
          setCount(3 - step);
          appSfx.tick();
        } else {
          setPhase("playing");
          appSfx.star();
        }
      }, step * 700),
    );
    return () => timers.forEach(clearTimeout);
  }, [phase, core]);

  // Leaving the app mid-round pauses it.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "active")
        setPhase((current) =>
          current === "playing" || current === "countdown" ? "paused" : current,
        );
    });
    return () => sub.remove();
  }, []);

  async function start(number) {
    setPicked(number);
    setHits(0);
    hitsRef.current = 0;
    setLives(3);
    setCount(3);
    setLostBy("");
    setResult(null);
    runIdRef.current = null;
    const target = game.target(number);
    setRun((current) => ({
      key: (current?.key || 0) + 1,
      stage: number,
      target,
    }));
    setCore(
      CORES[slug]({
        stage: number,
        target,
        sfx: appSfx,
        onHits: (value) => {
          hitsRef.current = value;
          setHits(value);
        },
        onLives: setLives,
        onEnd: (outcome, reason) => {
          setLostBy(outcome === "win" ? "" : reason || "hearts");
          setPhase(outcome === "win" ? "won" : "lost");
          if (outcome === "win") finishWin(number);
        },
      }),
    );
    setPhase("countdown");
    if (signedIn) {
      try {
        const data = await api("/games/start", {
          method: "POST",
          body: JSON.stringify({ game: slug, stage: number }),
        });
        runIdRef.current = data.runId;
      } catch {
        runIdRef.current = null;
      }
    }
  }

  const toMenu = () => {
    setRun(null);
    setCore(null);
    setPhase("menu");
  };

  const target = run?.target ?? game.target(stage);
  const percent = Math.min(100, Math.round((hits / target) * 100));
  const shownStage = run?.stage ?? stage;
  const stageName = game.stageNames[shownStage - 1];
  const inRound = phase === "countdown" || phase === "playing";

  // Largest 450:700 board that fits the space under the header.
  const board = area
    ? (() => {
        const width = Math.min(area.width, area.height * BOARD_RATIO);
        return { width, height: width / BOARD_RATIO };
      })()
    : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StackHeader
        title={game.title}
        subtitle={`${game.stages} stages · win ${formatPkr(settings.perStage)} per stage`}
        fallback="/play"
        right={
          rewards.status === "ready" ? (
            <Tap
              onPress={() => goBack("/play")}
              style={[styles.wallet, { backgroundColor: c.accentSoft }]}
            >
              <Coin size={22} />
              <Text style={[type.price, { fontSize: 14, color: c.ink }]}>
                {formatPkr(rewards.summary?.balance || 0)}
              </Text>
            </Tap>
          ) : (
            <Tap
              onPress={() => router.push(`/sign-in?next=/play/${slug}`)}
              style={[styles.wallet, { backgroundColor: c.brandSoft }]}
            >
              <Text style={[type.buttonSm, { color: c.brand }]}>
                Sign in to earn
              </Text>
            </Tap>
          )
        }
      />

      <View
        style={[
          styles.area,
          { paddingBottom: Math.max(10, insets.bottom + 6) },
        ]}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setArea({
            width: width - 20,
            height: height - Math.max(10, insets.bottom + 6) - 4,
          });
        }}
      >
        {board ? (
          <View
            style={[styles.board, { width: board.width, height: board.height }]}
          >
            {core ? (
              <GameBoard core={core} paused={phase !== "playing"} />
            ) : (
              <LinearGradient
                colors={["#312e81", "#1e1b4b"]}
                style={StyleSheet.absoluteFill}
              />
            )}

            {/* HUD */}
            <View style={styles.hud} pointerEvents="box-none">
              <View style={styles.hudRow} pointerEvents="box-none">
                <LinearGradient
                  colors={[game.tone.from, game.tone.to]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.stagePill}
                >
                  <Text style={styles.stageText}>Stage {shownStage}</Text>
                </LinearGradient>
                <View
                  style={styles.hearts}
                  accessibilityLabel={`${lives} hearts left`}
                >
                  {[0, 1, 2].map((i) => (
                    <Heart
                      key={i}
                      size={15}
                      weight="fill"
                      color={i < lives ? "#f43f5e" : "rgba(255,255,255,0.28)"}
                    />
                  ))}
                </View>
                <View style={{ flex: 1 }} />
                <HudButton
                  label={sound ? "Sound off" : "Sound on"}
                  onPress={() => setSound(!sound)}
                >
                  {sound ? (
                    <SpeakerHigh size={17} color="#ffffff" weight="fill" />
                  ) : (
                    <SpeakerSlash
                      size={17}
                      color="#ffffff"
                      weight="fill"
                      style={{ opacity: 0.55 }}
                    />
                  )}
                </HudButton>
                <HudButton
                  label={buzz ? "Vibration off" : "Vibration on"}
                  onPress={() => setBuzz(!buzz)}
                >
                  <Vibrate
                    size={17}
                    color="#ffffff"
                    weight={buzz ? "fill" : "regular"}
                    style={{ opacity: buzz ? 1 : 0.55 }}
                  />
                </HudButton>
                {phase === "playing" ? (
                  <HudButton label="Pause" onPress={() => setPhase("paused")}>
                    <Pause size={17} color="#ffffff" weight="fill" />
                  </HudButton>
                ) : null}
              </View>
              <View style={styles.hudRow} pointerEvents="none">
                <View style={styles.bar}>
                  <LinearGradient
                    colors={["#fcd34d", "#fbbf24", "#fb923c"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.barFill, { width: `${percent}%` }]}
                  />
                </View>
                <Text style={styles.count}>
                  {hits}/{target}
                </Text>
                <View style={styles.coinPill}>
                  <Text style={styles.coinText}>Rs {settings.perStage}</Text>
                </View>
              </View>
            </View>

            {/* Masti Run: hold ◀ ▶ to run and press Jump with another finger (or tap the board) */}
            {slug === "run" && inRound && core ? (
              <RunPad input={core.input} />
            ) : null}

            {phase === "countdown" ? (
              <View style={styles.center} pointerEvents="none">
                <Text style={styles.countBig}>{count}</Text>
                <View style={styles.countNote}>
                  <Text style={styles.countNoteText}>
                    {stageName} · {game.goal(target)} in{" "}
                    {game.seconds(shownStage)}s
                  </Text>
                </View>
              </View>
            ) : null}

            {phase === "menu" ? (
              <Overlay>
                <StageMenu
                  game={game}
                  stage={stage}
                  cleared={cleared}
                  paidToday={paidToday}
                  signedIn={signedIn}
                  offline={offline}
                  loading={rewards.status === "loading"}
                  leftToday={leftToday}
                  settings={settings}
                  onPick={setPicked}
                  onPlay={() => start(stage)}
                />
              </Overlay>
            ) : null}

            {phase === "paused" ? (
              <Overlay>
                <Panel>
                  <Text style={styles.panelTitle}>Paused</Text>
                  <Text style={styles.panelText}>
                    {hits} of {target} so far. The clock is stopped.
                  </Text>
                  <BigButton
                    tone={game.tone}
                    onPress={() => setPhase("playing")}
                    icon={<Play size={20} color="#fff" weight="fill" />}
                    label="Keep playing"
                  />
                  <TextButton label="Quit to stages" onPress={toMenu} />
                </Panel>
              </Overlay>
            ) : null}

            {phase === "won" ? (
              <Overlay>
                <WinPanel
                  game={game}
                  stage={shownStage}
                  result={result}
                  settings={settings}
                  onNext={() => start(Math.min(game.stages, shownStage + 1))}
                  onReplay={() => start(shownStage)}
                  onMenu={toMenu}
                />
              </Overlay>
            ) : null}

            {phase === "lost" ? (
              <Overlay>
                <Panel>
                  <View style={styles.lostIcon}>
                    <Text style={{ fontSize: 34 }}>
                      {lostBy === "time" ? "⏰" : "💥"}
                    </Text>
                  </View>
                  <Text style={styles.panelTitle}>
                    {lostBy === "time" ? "Time's up!" : "So close!"}
                  </Text>
                  <Text style={styles.panelText}>
                    You got{" "}
                    <Text
                      style={{
                        fontFamily: "Nunito_800ExtraBold",
                        color: "#17171c",
                      }}
                    >
                      {hits}
                    </Text>{" "}
                    of {target}
                    {lostBy === "time"
                      ? ` in ${game.seconds(shownStage)}s`
                      : ""}
                    . One more try?
                  </Text>
                  <BigButton
                    tone={game.tone}
                    onPress={() => start(shownStage)}
                    icon={
                      <ArrowCounterClockwise
                        size={19}
                        color="#fff"
                        weight="bold"
                      />
                    }
                    label="Try again"
                  />
                  <TextButton label="Pick a stage" onPress={toMenu} />
                </Panel>
              </Overlay>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/* ---------------- pieces ---------------- */

function HudButton({ label, onPress, children }) {
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={label}
      haptic={false}
      style={styles.hudButton}
    >
      {children}
    </Tap>
  );
}

/** Press-and-hold arrow: raw touch events so it works while another finger is on the board. */
/**
 * Masti Run's ◀ ▶ and Jump as ONE touch area that follows every finger by where it is.
 * (Android sends a second finger to the view the first finger pressed, so three separate buttons
 * would miss Jump while ◀ or ▶ is held.) A finger anywhere else in this area also jumps.
 */
function RunPad({ input }) {
  const rects = useRef({});
  const origin = useRef(null);
  const box = useRef(null);
  const measured = useRef(null);
  const fingers = useRef(new Map());
  const held = useRef({ left: false, right: false, jump: false });
  const [shown, setShown] = useState({
    left: false,
    right: false,
    jump: false,
  });

  const layoutLeft = (event) => {
    rects.current.left = event.nativeEvent.layout;
  };
  const layoutRight = (event) => {
    rects.current.right = event.nativeEvent.layout;
  };
  const layoutJump = (event) => {
    rects.current.jump = event.nativeEvent.layout;
  };
  /** Where the pad sits on screen (used when a touch has no locationX, e.g. the web preview). */
  const measure = () => {
    box.current?.measure?.((x, y, width, height, pageX, pageY) => {
      if (Number.isFinite(pageX) && Number.isFinite(pageY))
        measured.current = { x: pageX, y: pageY };
    });
  };
  const inside = (rect, x, y) =>
    Boolean(rect) &&
    x >= rect.x - 8 &&
    x <= rect.x + rect.width + 8 &&
    y >= rect.y - 14 &&
    y <= rect.y + rect.height + 14;

  function apply(next) {
    const prev = held.current;
    if (
      next.left === prev.left &&
      next.right === prev.right &&
      next.jump === prev.jump
    )
      return;
    if (next.left !== prev.left) input.setLeft(next.left);
    if (next.right !== prev.right) input.setRight(next.right);
    if (next.jump !== prev.jump) input.setJump(next.jump);
    held.current = next;
    setShown(next);
  }

  /** Which button a finger is on: "left", "right", or "jump" (Jump, or anywhere else here). */
  function where(touch) {
    const o = origin.current || measured.current;
    if (!o) return "jump";
    const x = touch.pageX - o.x;
    const y = touch.pageY - o.y;
    if (inside(rects.current.left, x, y)) return "left";
    if (inside(rects.current.right, x, y)) return "right";
    return "jump";
  }

  function refresh() {
    const on = [...fingers.current.values()];
    apply({
      left: on.includes("left"),
      right: on.includes("right"),
      jump: on.includes("jump"),
    });
  }

  const changedOf = (native) =>
    native.changedTouches ? Array.from(native.changedTouches) : [native];

  // Each finger keeps the button it pressed until it lifts (it may slide between ◀ and ▶).
  function onStart(event) {
    const native = event.nativeEvent;
    const changed = changedOf(native);
    const first = changed[0];
    if (
      first &&
      Number.isFinite(first.locationX) &&
      Number.isFinite(first.pageX)
    ) {
      origin.current = {
        x: first.pageX - first.locationX,
        y: first.pageY - first.locationY,
      };
    }
    for (const touch of changed)
      fingers.current.set(touch.identifier, where(touch));
    refresh();
  }

  function onMove(event) {
    for (const touch of changedOf(event.nativeEvent)) {
      const was = fingers.current.get(touch.identifier);
      if (was !== "left" && was !== "right") continue;
      const now = where(touch);
      if (now === "left" || now === "right")
        fingers.current.set(touch.identifier, now);
    }
    refresh();
  }

  function onEnd(event) {
    const native = event.nativeEvent;
    for (const touch of changedOf(native))
      fingers.current.delete(touch.identifier);
    if (native.touches && native.touches.length === 0) fingers.current.clear();
    refresh();
  }

  const releaseAll = () => {
    fingers.current.clear();
    refresh();
  };

  // let go of everything if the pad goes away mid-press (pause, round over)
  useEffect(
    () => () => {
      input.setLeft(false);
      input.setRight(false);
      input.setJump(false);
    },
    [input],
  );

  return (
    <View
      ref={box}
      onLayout={measure}
      style={styles.controls}
      onTouchStart={onStart}
      onTouchMove={onMove}
      onTouchEnd={onEnd}
      onTouchCancel={releaseAll}
    >
      <View
        pointerEvents="none"
        accessibilityRole="button"
        accessibilityLabel="Run left"
        onLayout={layoutLeft}
        style={[styles.hold, shown.left ? styles.holdDown : null]}
      >
        <CaretLeft size={30} color="#ffffff" weight="bold" />
      </View>
      <View
        pointerEvents="none"
        accessibilityRole="button"
        accessibilityLabel="Run right"
        onLayout={layoutRight}
        style={[
          styles.hold,
          { marginLeft: 10 },
          shown.right ? styles.holdDown : null,
        ]}
      >
        <CaretRight size={30} color="#ffffff" weight="bold" />
      </View>
      <View style={{ flex: 1 }} pointerEvents="none" />
      <View
        pointerEvents="none"
        accessibilityRole="button"
        accessibilityLabel="Jump"
        onLayout={layoutJump}
        style={[
          styles.hold,
          styles.holdWide,
          shown.jump ? styles.holdDown : null,
        ]}
      >
        <ArrowFatUp size={24} color="#ffffff" weight="fill" />
        <Text style={styles.jumpText}>Jump</Text>
      </View>
    </View>
  );
}

function Overlay({ children }) {
  return (
    <View style={styles.overlay}>
      <ScrollView
        contentContainerStyle={styles.overlayScroll}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

function Panel({ children }) {
  return <View style={styles.panel}>{children}</View>;
}

function BigButton({ tone, onPress, icon, label }) {
  return (
    <Tap onPress={onPress} haptic="medium" style={{ marginTop: 16 }}>
      <LinearGradient
        colors={[tone.from, tone.to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.big}
      >
        {icon}
        <Text style={styles.bigText}>{label}</Text>
      </LinearGradient>
    </Tap>
  );
}

function TextButton({ label, onPress }) {
  return (
    <Tap onPress={onPress} style={styles.textButton}>
      <Text style={styles.textButtonText}>{label}</Text>
    </Tap>
  );
}

function StageMenu({
  game,
  stage,
  cleared,
  paidToday,
  signedIn,
  offline,
  loading,
  leftToday,
  settings,
  onPick,
  onPlay,
}) {
  let note;
  if (loading) note = "Checking your coins…";
  else if (offline) note = "Coins are offline right now. You can still play.";
  else if (!signedIn)
    note = `Sign in to keep the ${formatPkr(settings.perStage)} you win on each stage.`;
  else if (leftToday <= 0)
    note = "You collected today's coins. Play for fun, more coins tomorrow!";
  else if (paidToday.has(stage))
    note = "This stage already paid today. Try another stage to earn more.";
  else
    note = `Clear this stage to earn ${formatPkr(Math.min(settings.perStage, leftToday))}!`;

  return (
    <Panel>
      <Text style={styles.menuEyebrow}>Choose a stage</Text>
      <View style={styles.stages}>
        {Array.from({ length: game.stages }, (_, i) => i + 1).map((number) => {
          const locked = number > cleared + 1;
          const done = number <= cleared;
          const active = number === stage;
          return (
            <Tap
              key={number}
              disabled={locked}
              onPress={() => onPick(number)}
              accessibilityLabel={
                locked ? `Stage ${number}, locked` : `Stage ${number}`
              }
              style={[
                styles.stageDot,
                {
                  backgroundColor: active
                    ? game.tone.from
                    : done
                      ? game.tone.soft
                      : "#f1efea",
                  borderColor: active ? game.tone.to : "transparent",
                },
              ]}
            >
              {locked ? (
                <Lock size={16} color="#9a9aa5" weight="bold" />
              ) : (
                <Text
                  style={[
                    styles.stageNumber,
                    {
                      color: active
                        ? "#ffffff"
                        : done
                          ? game.tone.ink
                          : "#3f3f48",
                    },
                  ]}
                >
                  {number}
                </Text>
              )}
              {paidToday.has(number) ? (
                <View style={styles.paid}>
                  <Trophy size={9} color="#78350f" weight="fill" />
                </View>
              ) : null}
            </Tap>
          );
        })}
      </View>
      <Text style={styles.stageLine}>
        <Text style={{ fontFamily: "Nunito_800ExtraBold", color: "#17171c" }}>
          {game.stageNames[stage - 1]}
        </Text>
      </Text>
      <View style={styles.goalRow}>
        <View style={[styles.goalChip, { backgroundColor: game.tone.soft }]}>
          <Text style={[styles.goalText, { color: game.tone.ink }]}>
            🎯 {game.goalShort(game.target(stage))}
          </Text>
        </View>
        <View style={[styles.goalChip, { backgroundColor: "#ffe4e6" }]}>
          <Timer size={14} color="#be123c" weight="bold" />
          <Text style={[styles.goalText, { color: "#be123c" }]}>
            {game.seconds(stage)} seconds
          </Text>
        </View>
        <View style={[styles.goalChip, { backgroundColor: "#f1efea" }]}>
          <Heart size={13} color="#e11d48" weight="fill" />
          <Text style={[styles.goalText, { color: "#3f3f48" }]}>3</Text>
        </View>
      </View>
      <View style={styles.how}>
        {game.how.map((line, i) => (
          <View key={line} style={styles.howRow}>
            <View
              style={[styles.howNumber, { backgroundColor: game.tone.soft }]}
            >
              <Text style={[styles.howNumberText, { color: game.tone.ink }]}>
                {i + 1}
              </Text>
            </View>
            <Text style={styles.howText}>{line}</Text>
          </View>
        ))}
      </View>
      <View style={styles.note}>
        <Text style={styles.noteText}>{note}</Text>
        {!signedIn && !loading && !offline ? (
          <Tap
            onPress={() => router.push(`/sign-in?next=/play/${game.slug}`)}
            style={styles.noteButton}
          >
            <Text style={styles.noteButtonText}>Sign in</Text>
          </Tap>
        ) : null}
      </View>
      <BigButton
        tone={game.tone}
        onPress={onPlay}
        icon={<Play size={22} color="#fff" weight="fill" />}
        label="Let's play!"
      />
    </Panel>
  );
}

function WinPanel({ game, stage, result, settings, onNext, onReplay, onMenu }) {
  const last = stage >= game.stages;
  return (
    <Panel>
      <LinearGradient
        colors={[game.tone.from, game.tone.to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.winBand}
      />
      <View style={styles.trophy}>
        <Trophy size={40} color="#f59e0b" weight="fill" />
      </View>
      <Text style={[styles.panelTitle, { marginTop: 8 }]}>
        Stage {stage} cleared!
      </Text>
      <Text style={styles.panelText}>
        {game.stageNames[stage - 1]} is safe. Super shooting!
      </Text>
      <View style={{ marginTop: 14, minHeight: 80 }}>
        <RewardResult result={result} game={game} settings={settings} />
      </View>
      {!last ? (
        <BigButton
          tone={game.tone}
          onPress={onNext}
          icon={null}
          label={`Next stage · ${game.stageNames[stage]}`}
        />
      ) : (
        <BigButton
          tone={game.tone}
          onPress={onReplay}
          icon={<ArrowCounterClockwise size={19} color="#fff" weight="bold" />}
          label="Play again"
        />
      )}
      <TextButton label="All stages" onPress={onMenu} />
    </Panel>
  );
}

function RewardResult({ result, game, settings }) {
  if (!result) {
    return (
      <View
        style={[
          styles.result,
          { alignItems: "center", justifyContent: "center", minHeight: 80 },
        ]}
      >
        <Text style={styles.resultText}>Counting your coins…</Text>
      </View>
    );
  }
  if (result.kind === "earned") {
    return (
      <View style={styles.earned}>
        <Coin size={52} />
        <View style={{ flex: 1 }}>
          <Text style={styles.earnedAmount}>+{formatPkr(result.amount)}</Text>
          <Text style={styles.earnedLine}>
            Added to your credits · balance {formatPkr(result.balance)}
          </Text>
          <Text style={styles.earnedSmall}>
            Today {formatPkr(result.todayEarned)} of{" "}
            {formatPkr(result.dailyCap)} · month {formatPkr(result.monthEarned)}{" "}
            of {formatPkr(result.monthlyCap)}
          </Text>
        </View>
      </View>
    );
  }
  const notes = {
    guest: `You won ${formatPkr(settings.perStage)}! Sign in to keep it next time.`,
    month: `You collected this month's ${formatPkr(settings.monthlyCap)}! 🎉 New coins from the 1st of next month.`,
    cap: `You collected today's ${formatPkr(settings.dailyCap)}. Come back tomorrow for more coins!`,
    already:
      "This stage already paid you today. Try the next stage to earn more!",
    off: "Rewards are paused right now, but that was great playing!",
    error: result.message,
  };
  return (
    <View style={styles.result}>
      {result.kind === "guest" ? (
        <Sparkle
          size={18}
          color="#f59e0b"
          weight="fill"
          style={{ alignSelf: "center" }}
        />
      ) : null}
      <Text
        style={[
          styles.resultText,
          result.kind === "error" ? { color: "#be123c" } : null,
        ]}
      >
        {notes[result.kind] || notes.off}
      </Text>
      {result.kind === "guest" ? (
        <Tap
          onPress={() => router.push(`/sign-in?next=/play/${game.slug}`)}
          style={[styles.noteButton, { alignSelf: "center", marginTop: 8 }]}
        >
          <Text style={styles.noteButtonText}>Sign in / Create account</Text>
        </Tap>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wallet: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
  },
  area: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingTop: 4,
  },
  board: {
    borderRadius: 26,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#ffffff",
    backgroundColor: "#1e1b4b",
  },
  hud: { position: "absolute", left: 0, right: 0, top: 0, padding: 9, gap: 7 },
  hudRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  stagePill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  stageText: {
    fontFamily: "Fredoka_700Bold",
    fontSize: 12.5,
    color: "#ffffff",
  },
  hearts: {
    flexDirection: "row",
    gap: 2,
    backgroundColor: "rgba(0,0,0,0.3)",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  hudButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.32)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  bar: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "rgba(0,0,0,0.3)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  barFill: { height: "100%", borderRadius: 6 },
  count: {
    minWidth: 52,
    textAlign: "center",
    fontFamily: "Fredoka_700Bold",
    fontSize: 12.5,
    color: "#ffffff",
    backgroundColor: "rgba(0,0,0,0.3)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: "hidden",
  },
  coinPill: {
    backgroundColor: "#fcd34d",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  coinText: { fontFamily: "Fredoka_700Bold", fontSize: 12, color: "#78350f" },
  controls: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  hold: {
    width: 62,
    height: 62,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.6)",
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  holdWide: {
    width: 104,
    flexDirection: "row",
    gap: 4,
  },
  jumpText: {
    fontFamily: "Fredoka_700Bold",
    fontSize: 16,
    color: "#ffffff",
  },
  holdDown: {
    backgroundColor: "rgba(255,255,255,0.45)",
    transform: [{ scale: 0.94 }],
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  countBig: {
    fontFamily: "Fredoka_700Bold",
    fontSize: 96,
    lineHeight: 104,
    color: "#ffffff",
    textShadowColor: "rgba(49,46,129,0.6)",
    textShadowOffset: { width: 0, height: 6 },
    textShadowRadius: 0,
  },
  countNote: {
    marginTop: 6,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.35)",
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  countNoteText: {
    fontFamily: "Fredoka_600SemiBold",
    fontSize: 14,
    color: "#ffffff",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15,23,42,0.5)",
  },
  overlayScroll: { flexGrow: 1, justifyContent: "center", padding: 14 },
  panel: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 18,
    overflow: "hidden",
  },
  panelTitle: {
    fontFamily: "Fredoka_700Bold",
    fontSize: 27,
    lineHeight: 32,
    color: "#17171c",
    textAlign: "center",
  },
  panelText: {
    marginTop: 4,
    fontFamily: "Nunito_600SemiBold",
    fontSize: 13.5,
    lineHeight: 19,
    color: "#7c7c87",
    textAlign: "center",
  },
  lostIcon: {
    alignSelf: "center",
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffe4e6",
    marginBottom: 8,
  },
  big: {
    height: 52,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  bigText: { fontFamily: "Fredoka_700Bold", fontSize: 17, color: "#ffffff" },
  textButton: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    borderRadius: 14,
  },
  textButtonText: {
    fontFamily: "Nunito_700Bold",
    fontSize: 14,
    color: "#7c7c87",
  },
  menuEyebrow: {
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 11,
    letterSpacing: 1.4,
    color: "#7c7c87",
    textTransform: "uppercase",
    textAlign: "center",
  },
  stages: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 10,
  },
  stageDot: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  stageNumber: { fontFamily: "Fredoka_700Bold", fontSize: 18 },
  paid: {
    position: "absolute",
    top: -3,
    right: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#fcd34d",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#ffffff",
  },
  stageLine: {
    marginTop: 12,
    textAlign: "center",
    fontFamily: "Nunito_600SemiBold",
    fontSize: 15,
    color: "#17171c",
  },
  goalRow: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 8,
  },
  goalChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  goalText: { fontFamily: "Nunito_800ExtraBold", fontSize: 12.5 },
  how: { marginTop: 12, gap: 7 },
  howRow: { flexDirection: "row", gap: 9, alignItems: "flex-start" },
  howNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  howNumberText: { fontFamily: "Fredoka_700Bold", fontSize: 12 },
  howText: {
    flex: 1,
    fontFamily: "Nunito_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
    color: "#3f3f48",
  },
  note: {
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    padding: 10,
    gap: 8,
  },
  noteText: {
    fontFamily: "Nunito_700Bold",
    fontSize: 12.5,
    lineHeight: 17,
    color: "#78350f",
  },
  noteButton: {
    alignSelf: "flex-start",
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: "#fcd34d",
    alignItems: "center",
    justifyContent: "center",
  },
  noteButtonText: {
    fontFamily: "Fredoka_700Bold",
    fontSize: 13.5,
    color: "#78350f",
  },
  winBand: { position: "absolute", left: 0, right: 0, top: 0, height: 72 },
  trophy: {
    alignSelf: "center",
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: "#fcd34d",
    marginTop: 14,
  },
  result: { borderRadius: 16, backgroundColor: "#f6f4f0", padding: 12, gap: 4 },
  resultText: {
    fontFamily: "Nunito_700Bold",
    fontSize: 13.5,
    lineHeight: 19,
    color: "#17171c",
    textAlign: "center",
  },
  earned: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 18,
    backgroundColor: "#fcd34d",
    padding: 12,
    borderBottomWidth: 5,
    borderBottomColor: "#d97706",
  },
  earnedAmount: {
    fontFamily: "Fredoka_700Bold",
    fontSize: 26,
    lineHeight: 30,
    color: "#451a03",
  },
  earnedLine: { fontFamily: "Nunito_700Bold", fontSize: 12, color: "#451a03" },
  earnedSmall: {
    fontFamily: "Nunito_600SemiBold",
    fontSize: 11,
    color: "rgba(69,26,3,0.75)",
  },
});
