"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowBigUp,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Heart,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from "@/components/icons";
import { GAMES } from "@/components/games/rules";
import { saveCleared } from "@/components/games/rules";
import { readMuted, setMuted, sfx } from "@/components/games/sound";
import { notifyProgress, useGameProgress, useRewards } from "@/components/games/useRewards";
import { createRunGame } from "@/components/games/runGame";
import { createPlaneGame } from "@/components/games/planeGame";
import { GameArt } from "@/components/games/GameArt";
import { apiFetch } from "@/lib/browser";
import { formatPkr } from "@/lib/format";
import { cn } from "@/lib/cn";

const CREATORS = { run: createRunGame, plane: createPlaneGame };
const MUTE_EVENT = "mastimall:game-muted";

function subscribeMuted(callback) {
  window.addEventListener(MUTE_EVENT, callback);
  return () => window.removeEventListener(MUTE_EVENT, callback);
}

function useMuted() {
  return useSyncExternalStore(subscribeMuted, readMuted, () => false);
}

/**
 * One game, full screen on phones: HUD, canvas, on-screen buttons and every overlay
 * (stage picker, countdown, pause, win with the coin, try again).
 */
export function GameScreen({ slug }) {
  const game = GAMES[slug];
  const reduce = useReducedMotion();
  const rewards = useRewards();
  const progress = useGameProgress();
  const muted = useMuted();
  const cleared = progress[slug] || 0;
  const nextOpen = Math.min(game.stages, cleared + 1);

  const [picked, setPicked] = useState(null);
  const stage = picked ?? nextOpen;
  const [phase, setPhase] = useState("menu"); // menu | countdown | playing | paused | won | lost
  const [run, setRun] = useState(null); // { key, stage, target }
  const [hits, setHits] = useState(0);
  const [lives, setLives] = useState(3);
  const [count, setCount] = useState(3);
  const [result, setResult] = useState(null);
  const [lostBy, setLostBy] = useState(""); // "time" | "hearts"

  const canvasRef = useRef(null);
  const boardRef = useRef(null);
  const engineRef = useRef(null);
  const runIdRef = useRef(null);
  const hitsRef = useRef(0);

  const signedIn = rewards.status === "ready";
  const offline = rewards.status === "unavailable";
  const settings = rewards.settings;
  const paidToday = new Set(
    (rewards.summary?.clearedToday || []).filter((row) => row.game === slug).map((row) => row.stage)
  );
  const leftToday = rewards.summary?.leftToday ?? settings.dailyCap;
  const leftMonth = rewards.summary?.leftMonth ?? settings.monthlyCap;

  // ---- game engine lifecycle: one engine per run ----
  useEffect(() => {
    if (!run || !canvasRef.current) return undefined;
    const create = CREATORS[slug];
    const engine = create(canvasRef.current, {
      stage: run.stage,
      target: run.target,
      onHits: (value) => {
        hitsRef.current = value;
        setHits(value);
      },
      onLives: setLives,
      onEnd: (outcome, reason) => {
        setLostBy(outcome === "win" ? "" : reason || "hearts");
        setPhase(outcome === "win" ? "won" : "lost");
      },
    });
    engine.setPaused(true);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [run, slug]);

  useEffect(() => {
    engineRef.current?.setPaused(phase !== "playing");
  }, [phase, run]);

  // ---- 3, 2, 1, GO ----
  useEffect(() => {
    if (phase !== "countdown") return undefined;
    const timers = [1, 2, 3].map((step) =>
      window.setTimeout(() => {
        if (step < 3) {
          setCount(3 - step);
          sfx.pop();
        } else {
          setPhase("playing");
          sfx.star();
        }
      }, step * 700)
    );
    return () => timers.forEach(window.clearTimeout);
  }, [phase, run]);

  // ---- Esc / P pauses ----
  useEffect(() => {
    function onKey(event) {
      if (event.key !== "Escape" && event.key !== "p" && event.key !== "P") return;
      setPhase((current) => (current === "playing" ? "paused" : current === "paused" ? "playing" : current));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Leaving the tab in the middle of a round pauses it.
  useEffect(() => {
    function onHide() {
      if (document.hidden) setPhase((current) => (current === "playing" ? "paused" : current));
    }
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  const start = useCallback(
    async (stageNumber) => {
      const target = game.target(stageNumber);
      setPicked(stageNumber);
      setHits(0);
      hitsRef.current = 0;
      setLives(3);
      setCount(3);
      setResult(null);
      runIdRef.current = null;
      setRun((current) => ({ key: (current?.key || 0) + 1, stage: stageNumber, target }));
      setPhase("countdown");
      sfx.pop();
      // Space fires in the game: make sure it cannot also "click" a focused button (pause, sound).
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      // Bring the whole board into view (phones: the store header sits above it).
      const box = boardRef.current?.getBoundingClientRect();
      if (box && (box.top < 0 || box.bottom > window.innerHeight)) {
        // Line the bottom up with the screen: the sticky store header stays above the board, not over it.
        boardRef.current.scrollIntoView({ block: "end", behavior: "smooth" });
      }
      if (signedIn) {
        try {
          const data = await apiFetch("/games/start", {
            method: "POST",
            body: JSON.stringify({ game: slug, stage: stageNumber }),
          });
          runIdRef.current = data.runId;
        } catch {
          runIdRef.current = null;
        }
      }
    },
    [game, signedIn, slug]
  );

  // ---- a stage was won: unlock the next one and ask the server for the coins ----
  const finishedKey = useRef(0);
  const refreshRewards = rewards.refresh;
  useEffect(() => {
    if (phase !== "won" || !run || finishedKey.current === run.key) return;
    finishedKey.current = run.key;
    saveCleared(slug, run.stage);
    notifyProgress();
    const runId = runIdRef.current;
    runIdRef.current = null;
    const done = (value) => setResult(value);
    if (offline) {
      done({ kind: "error", message: "Great win! Coins can't be saved right now. Please try again in a little while." });
      return;
    }
    if (!signedIn) {
      done({ kind: "guest" });
      return;
    }
    if (!runId) {
      done({ kind: "error", message: "We couldn't save this round. Check your internet and play again." });
      return;
    }
    apiFetch("/games/finish", { method: "POST", body: JSON.stringify({ runId, hits: hitsRef.current }) })
      .then((data) => {
        if (data.awarded > 0) sfx.coin();
        done({
          kind: data.reason,
          amount: data.awarded,
          balance: data.balance,
          todayEarned: data.todayEarned,
          dailyCap: data.dailyCap,
          monthEarned: data.monthEarned,
          monthlyCap: data.monthlyCap,
        });
        refreshRewards();
      })
      .catch((error) => done({ kind: "error", message: error.message }));
  }, [phase, run, signedIn, offline, slug, refreshRewards]);

  function toggleMute() {
    setMuted(!muted);
    window.dispatchEvent(new Event(MUTE_EVENT));
  }

  function hold(direction, value) {
    const input = engineRef.current?.input;
    if (!input) return;
    if (direction === "left") input.setLeft(value);
    else if (direction === "jump") input.setJump?.(value);
    else input.setRight(value);
  }

  const target = run?.target ?? game.target(stage);
  const percent = Math.min(100, Math.round((hits / target) * 100));
  const inRound = phase === "countdown" || phase === "playing" || phase === "paused";
  const stageName = game.stageNames[(run?.stage ?? stage) - 1];

  return (
    <div className="mx-auto w-full max-w-6xl px-3 pb-24 pt-3 sm:px-4 sm:pt-5 lg:pb-10">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Link
          href="/play"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink shadow-soft hover:border-brand hover:text-brand"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          All games
        </Link>
        <WalletChip rewards={rewards} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {/* ---------- the game ---------- */}
        <section
          aria-label={`${game.title} game`}
          ref={boardRef}
          className="relative mx-auto w-full max-w-[min(100%,calc((100svh-200px)*0.643))] scroll-mb-3 overflow-hidden lg:max-w-[min(100%,calc((100svh-270px)*0.643))] rounded-[28px] border-4 border-white bg-[#1e1b4b] shadow-[0_24px_60px_-20px_rgba(49,46,129,0.55)] ring-1 ring-brand/20"
          style={{ aspectRatio: "450 / 700" }}
        >
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full touch-none select-none"
            aria-label={`${game.title}: ${game.how[0]}`}
          />

          {/* HUD */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-2.5 sm:p-3">
            <div className="flex items-center gap-2">
              <span
                className="rounded-full px-2.5 py-1 font-display text-xs font-bold text-white shadow-md"
                style={{ background: `linear-gradient(135deg, ${game.tone.from}, ${game.tone.to})` }}
              >
                Stage {run?.stage ?? stage}
              </span>
              <span className="flex items-center gap-0.5 rounded-full bg-black/30 px-2 py-1 backdrop-blur" aria-label={`${lives} hearts left`}>
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={i}
                    size={15}
                    aria-hidden="true"
                    className={cn("transition", i < lives ? "fill-rose-500 text-rose-500" : "fill-white/20 text-white/30")}
                  />
                ))}
              </span>
              <div className="pointer-events-auto ml-auto flex gap-1.5">
                <HudButton label={muted ? "Sound on" : "Sound off"} onClick={toggleMute}>
                  {muted ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
                </HudButton>
                {phase === "playing" ? (
                  <HudButton label="Pause" onClick={() => setPhase("paused")}>
                    <Pause size={17} aria-hidden="true" />
                  </HudButton>
                ) : null}
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="relative h-3.5 flex-1 overflow-hidden rounded-full bg-black/30 ring-1 ring-white/25 backdrop-blur">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 transition-[width] duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span className="min-w-[54px] rounded-full bg-black/30 px-2 py-0.5 text-center font-display text-xs font-bold tabular-nums text-white backdrop-blur">
                {hits}/{target}
              </span>
              <span className="flex items-center gap-1 rounded-full bg-amber-300 px-2 py-0.5 font-display text-xs font-bold text-amber-950 shadow">
                <Coins size={13} aria-hidden="true" />
                Rs {settings.perStage}
              </span>
            </div>
          </div>

          {/* Touch screens: big on-screen buttons. Computers: keyboard (hint below). */}
          {phase === "playing" || phase === "countdown" ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 hidden items-end justify-between px-3 [@media(pointer:coarse)]:flex">
              {slug === "run" ? (
                <>
                  <div className="flex gap-2">
                    <HoldPad direction="left" label="Run left" onHold={hold}>
                      <ChevronLeft size={30} strokeWidth={3} aria-hidden="true" />
                    </HoldPad>
                    <HoldPad direction="right" label="Run right" onHold={hold}>
                      <ChevronRight size={30} strokeWidth={3} aria-hidden="true" />
                    </HoldPad>
                  </div>
                  <HoldPad direction="jump" label="Jump" onHold={hold} wide>
                    <ArrowBigUp size={26} strokeWidth={2.5} aria-hidden="true" className="fill-white/30" />
                    <span className="font-display text-sm font-bold">Jump</span>
                  </HoldPad>
                </>
              ) : (
                <>
                  <HoldPad direction="left" label="Move left" onHold={hold}>
                    <ChevronLeft size={30} strokeWidth={3} aria-hidden="true" />
                  </HoldPad>
                  <HoldPad direction="right" label="Move right" onHold={hold}>
                    <ChevronRight size={30} strokeWidth={3} aria-hidden="true" />
                  </HoldPad>
                </>
              )}
            </div>
          ) : null}

          {phase === "playing" || phase === "countdown" ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 hidden justify-center [@media(pointer:fine)]:flex">
              <p className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-black/35 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur">
                <Kbd>←</Kbd>
                <Kbd>→</Kbd>
                {slug === "plane" ? (
                  <>
                    <Kbd>↑</Kbd>
                    <Kbd>↓</Kbd> fly · <Kbd>Esc</Kbd> pause
                  </>
                ) : (
                  <>
                    run · <Kbd>Space</Kbd> jump · <Kbd>Esc</Kbd> pause
                  </>
                )}
              </p>
            </div>
          ) : null}

          <AnimatePresence mode="wait">
            {phase === "menu" ? (
              <Overlay key="menu" reduce={reduce}>
                <StageMenu
                  game={game}
                  stage={stage}
                  cleared={cleared}
                  paidToday={paidToday}
                  signedIn={signedIn}
                  offline={offline}
                  loading={rewards.status === "loading"}
                  leftToday={leftToday}
                  leftMonth={leftMonth}
                  settings={settings}
                  onPick={setPicked}
                  onPlay={() => start(stage)}
                />
              </Overlay>
            ) : null}

            {phase === "countdown" ? (
              <motion.div
                key={`count-${count}`}
                initial={reduce ? false : { scale: 2.2, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.4, opacity: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 18 }}
                className="pointer-events-none absolute inset-0 z-20 grid place-items-center"
              >
                <div className="text-center">
                  <p className="font-display text-[96px] font-bold leading-none text-white drop-shadow-[0_6px_0_rgba(49,46,129,0.6)]">
                    {count}
                  </p>
                  <p className="mt-2 rounded-full bg-black/30 px-4 py-1.5 font-display text-sm font-semibold text-white backdrop-blur">
                    {stageName} · {game.goal(target)} in {game.seconds(run?.stage ?? stage)}s
                  </p>
                </div>
              </motion.div>
            ) : null}

            {phase === "paused" ? (
              <Overlay key="paused" reduce={reduce}>
                <Panel>
                  <p className="font-display text-3xl font-bold text-ink">Paused</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {hits} of {target} so far. Take a breath!
                  </p>
                  <div className="mt-5 grid gap-2">
                    <BigButton tone={game.tone} onClick={() => setPhase("playing")}>
                      <Play size={20} aria-hidden="true" className="fill-current" />
                      Keep playing
                    </BigButton>
                    <button
                      type="button"
                      onClick={() => {
                        setRun(null);
                        setPhase("menu");
                      }}
                      className="h-11 rounded-2xl text-sm font-semibold text-ink-muted hover:bg-canvas hover:text-ink"
                    >
                      Quit to stages
                    </button>
                  </div>
                </Panel>
              </Overlay>
            ) : null}

            {phase === "won" ? (
              <Overlay key="won" reduce={reduce}>
                <WinPanel
                  game={game}
                  slug={slug}
                  stage={run?.stage ?? stage}
                  result={result}
                  settings={settings}
                  reduce={reduce}
                  onNext={() => start(Math.min(game.stages, (run?.stage ?? stage) + 1))}
                  onReplay={() => start(run?.stage ?? stage)}
                  onMenu={() => {
                    setRun(null);
                    setPhase("menu");
                  }}
                />
              </Overlay>
            ) : null}

            {phase === "lost" ? (
              <Overlay key="lost" reduce={reduce}>
                <Panel>
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-rose-100 text-4xl" aria-hidden="true">
                    {lostBy === "time" ? "⏰" : "💥"}
                  </div>
                  <p className="mt-3 font-display text-3xl font-bold text-ink">{lostBy === "time" ? "Time's up!" : "So close!"}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    You got <b className="text-ink">{hits}</b> of {target}. One more try?
                  </p>
                  <div className="mt-5 grid gap-2">
                    <BigButton tone={game.tone} onClick={() => start(run?.stage ?? stage)}>
                      <RotateCcw size={19} aria-hidden="true" />
                      Try again
                    </BigButton>
                    <button
                      type="button"
                      onClick={() => {
                        setRun(null);
                        setPhase("menu");
                      }}
                      className="h-11 rounded-2xl text-sm font-semibold text-ink-muted hover:bg-canvas hover:text-ink"
                    >
                      Pick a stage
                    </button>
                  </div>
                </Panel>
              </Overlay>
            ) : null}
          </AnimatePresence>
        </section>

        {/* ---------- side panel ---------- */}
        <aside className={cn("gap-3", inRound ? "hidden lg:grid" : "grid")}>
          <div
            className="relative overflow-hidden rounded-3xl p-4 text-white shadow-soft"
            style={{ background: `linear-gradient(135deg, ${game.tone.from}, ${game.tone.to})` }}
          >
            <GameArt slug={slug} className="absolute -right-4 -top-3 h-28 w-28 opacity-90" />
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/80">Now playing</p>
            <h1 className="mt-0.5 font-display text-2xl font-bold leading-tight">{game.title}</h1>
            <p className="mt-1 max-w-[70%] text-sm text-white/90">{game.tagline}</p>
          </div>
          <div className="rounded-3xl border border-line/70 bg-white p-4 shadow-soft">
            <h2 className="font-display text-base font-semibold text-ink">How to play</h2>
            <ol className="mt-2 grid gap-2">
              {game.how.map((line, i) => (
                <li key={line} className="flex gap-2.5 text-sm text-ink">
                  <span
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-full font-display text-xs font-bold"
                    style={{ background: game.tone.soft, color: game.tone.ink }}
                  >
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{line}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 shadow-soft">
            <h2 className="flex items-center gap-1.5 font-display text-base font-semibold text-ink">
              <Coins size={17} className="text-amber-500" aria-hidden="true" />
              Earn while you play
            </h2>
            <ul className="mt-2 grid gap-1.5 text-sm text-ink-muted">
              <li>
                Clear a stage: <b className="text-ink">{formatPkr(settings.perStage)}</b> credit.
              </li>
              <li>
                Up to <b className="text-ink">{formatPkr(settings.dailyCap)}</b> a day and <b className="text-ink">{formatPkr(settings.monthlyCap)}</b> a month. Each stage pays once a day.
              </li>
              <li>
                Use credits for up to <b className="text-ink">{settings.maxPercent}%</b> of an order from {formatPkr(settings.minOrder)}.
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ---------------- pieces ---------------- */

function WalletChip({ rewards }) {
  if (rewards.status === "loading") return <span className="skeleton h-10 w-32 rounded-full" />;
  if (rewards.status === "unavailable") {
    return (
      <span className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-sm font-semibold text-ink-muted shadow-soft">
        <Coins size={16} aria-hidden="true" />
        Coins offline
      </span>
    );
  }
  if (rewards.status !== "ready") {
    return (
      <Link
        href="/account?next=/play"
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-amber-300 px-3.5 font-display text-sm font-bold text-amber-950 shadow-soft hover:brightness-105"
      >
        <Coins size={16} aria-hidden="true" />
        Sign in to earn
      </Link>
    );
  }
  return (
    <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-300 to-amber-400 px-3.5 font-display text-sm font-bold text-amber-950 shadow-soft">
      <Coins size={16} aria-hidden="true" />
      {formatPkr(rewards.summary.balance)}
      <span className="font-semibold text-amber-900/70">credits</span>
    </span>
  );
}

function Kbd({ children }) {
  return (
    <kbd className="inline-grid min-w-[22px] place-items-center rounded-md border border-white/40 bg-white/15 px-1.5 py-0.5 font-sans text-[11px] font-bold leading-none">
      {children}
    </kbd>
  );
}

function HudButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-full bg-black/30 text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-black/45 active:scale-95"
    >
      {children}
    </button>
  );
}

function Overlay({ children, reduce }) {
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-0 z-30 grid place-items-center overflow-y-auto bg-[#1e1b4b]/55 p-4 backdrop-blur-[3px]"
    >
      <motion.div
        initial={reduce ? false : { y: 24, scale: 0.94 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        className="w-full max-w-[340px]"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function Panel({ children, className }) {
  return <div className={cn("rounded-[26px] bg-white p-5 text-center shadow-2xl", className)}>{children}</div>;
}

function BigButton({ tone, children, className, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl font-display text-lg font-bold text-white shadow-[0_6px_0_rgba(15,23,42,0.18)] transition hover:brightness-110 active:translate-y-[3px] active:shadow-[0_3px_0_rgba(15,23,42,0.18)] disabled:opacity-60",
        className
      )}
      style={{ background: `linear-gradient(135deg, ${tone.from}, ${tone.to})` }}
      {...props}
    >
      {children}
    </button>
  );
}

/** A big touch button that stays pressed while a finger is on it (fingers can press several at once). */
function HoldPad({ direction, label, onHold, wide = false, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "pointer-events-auto grid h-14 touch-none select-none place-items-center rounded-2xl border-2 border-white/60 bg-black/20 text-white shadow-lg backdrop-blur active:scale-95 active:bg-white/45",
        wide ? "w-24 grid-flow-col gap-1 px-2" : "w-14",
      )}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        onHold(direction, true);
      }}
      onPointerUp={() => onHold(direction, false)}
      onLostPointerCapture={() => onHold(direction, false)}
      onPointerCancel={() => onHold(direction, false)}
      onContextMenu={(event) => event.preventDefault()}
    >
      {children}
    </button>
  );
}

function StageMenu({ game, stage, cleared, paidToday, signedIn, offline, loading, leftToday, leftMonth, settings, onPick, onPlay }) {
  return (
    <Panel className="p-4 sm:p-5">
      <GameArt slug={game.slug} className="mx-auto -mt-1 h-20 w-20" />
      <p className="mt-1 font-display text-[26px] font-bold leading-tight text-ink">{game.title}</p>
      <p className="mt-0.5 text-[13px] text-ink-muted">{game.tagline}</p>

      <p className="mt-4 text-left text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">Pick a stage</p>
      <div className="mt-1.5 grid grid-cols-5 gap-1.5">
        {Array.from({ length: game.stages }, (_, i) => i + 1).map((number) => {
          const locked = number > cleared + 1;
          const active = number === stage;
          const paid = paidToday.has(number);
          return (
            <button
              key={number}
              type="button"
              disabled={locked}
              aria-pressed={active}
              aria-label={`Stage ${number}${locked ? ", locked" : ""}${paid ? ", reward collected today" : ""}`}
              onClick={() => onPick(number)}
              className={cn(
                "relative grid aspect-square place-items-center rounded-2xl border-2 font-display text-lg font-bold transition",
                active ? "scale-105 border-transparent text-white shadow-lg" : "border-line bg-canvas text-ink hover:border-brand",
                locked && "border-dashed bg-white text-ink-muted/60"
              )}
              style={active ? { background: `linear-gradient(135deg, ${game.tone.from}, ${game.tone.to})` } : undefined}
            >
              {locked ? <Lock size={16} aria-hidden="true" /> : number}
              {paid ? (
                <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
                  <Check size={12} strokeWidth={3} aria-hidden="true" />
                </span>
              ) : number <= cleared ? (
                <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-amber-300 text-amber-900 ring-2 ring-white">
                  <Trophy size={10} aria-hidden="true" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-left text-[13px] text-ink">
        <b>{game.stageNames[stage - 1]}</b>
        <span className="text-ink-muted">
          {" "}
          · {game.goal(game.target(stage))} in {game.seconds(stage)}s to win
        </span>
      </p>

      <div className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-left text-[12.5px] leading-snug text-amber-900 ring-1 ring-amber-200">
        {loading ? (
          "Checking your coins…"
        ) : offline ? (
          "Coins are taking a short break. Play for fun, they will be back soon!"
        ) : !signedIn ? (
          <>
            Win = <b>{formatPkr(settings.perStage)}</b> credit.{" "}
            <Link href={`/account?next=/play/${game.slug}`} className="font-bold underline underline-offset-2">
              Sign in
            </Link>{" "}
            to keep it.
          </>
        ) : !settings.enabled ? (
          "Rewards are paused right now. Play for fun!"
        ) : leftMonth <= 0 ? (
          <>You collected this month&apos;s {formatPkr(settings.monthlyCap)}! New coins from the 1st. Play for fun till then.</>
        ) : leftToday <= 0 ? (
          "You collected today's coins. Play for fun, more coins tomorrow!"
        ) : paidToday.has(stage) ? (
          "This stage already paid today. Try another stage to earn more."
        ) : (
          <>
            Clear this stage to earn <b>{formatPkr(Math.min(settings.perStage, leftToday))}</b>!
          </>
        )}
      </div>

      <BigButton tone={game.tone} className="mt-4" onClick={onPlay}>
        <Play size={22} aria-hidden="true" className="fill-current" />
        Let&apos;s play!
      </BigButton>
    </Panel>
  );
}

function WinPanel({ game, slug, stage, result, settings, reduce, onNext, onReplay, onMenu }) {
  const last = stage >= game.stages;
  return (
    <Panel className="relative overflow-hidden">
      <div
        className="absolute inset-x-0 top-0 h-24 opacity-90"
        style={{ background: `linear-gradient(135deg, ${game.tone.from}, ${game.tone.to})` }}
        aria-hidden="true"
      />
      <div className="relative">
        <motion.div
          initial={reduce ? false : { scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 12, delay: 0.1 }}
          className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-white shadow-lg ring-4 ring-amber-300"
        >
          <Trophy size={40} className="text-amber-500" aria-hidden="true" />
        </motion.div>
        <p className="mt-2 font-display text-[28px] font-bold leading-tight text-ink">Stage {stage} cleared!</p>
        <p className="text-sm text-ink-muted">{game.stageNames[stage - 1]} is safe. Super shooting!</p>

        <div className="mt-4 min-h-[86px]" aria-live="polite">
          <RewardResult result={result} slug={slug} settings={settings} reduce={reduce} />
        </div>

        <div className="mt-4 grid gap-2">
          {!last ? (
            <BigButton tone={game.tone} onClick={onNext}>
              Next stage
              <ChevronRight size={22} aria-hidden="true" />
            </BigButton>
          ) : (
            <BigButton tone={game.tone} onClick={onReplay}>
              <RotateCcw size={19} aria-hidden="true" />
              Play again
            </BigButton>
          )}
          <button
            type="button"
            onClick={onMenu}
            className="h-11 rounded-2xl text-sm font-semibold text-ink-muted hover:bg-canvas hover:text-ink"
          >
            All stages
          </button>
        </div>
      </div>
    </Panel>
  );
}

function RewardResult({ result, slug, settings, reduce }) {
  if (!result) {
    return (
      <div className="grid h-[86px] place-items-center rounded-2xl bg-canvas text-sm font-semibold text-ink-muted">
        Counting your coins…
      </div>
    );
  }
  if (result.kind === "earned") {
    return (
      <motion.div
        initial={reduce ? false : { y: 16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-300 to-amber-400 p-3 text-left text-amber-950 shadow-[0_6px_0_#d97706]"
      >
        <motion.span
          animate={reduce ? undefined : { rotateY: [0, 360] }}
          transition={{ duration: 1.1, repeat: 2, ease: "easeInOut" }}
          className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-amber-200 font-display text-xl font-black ring-4 ring-amber-100"
          aria-hidden="true"
        >
          Rs
        </motion.span>
        <span>
          <span className="block font-display text-2xl font-black leading-none">+{formatPkr(result.amount)}</span>
          <span className="mt-1 block text-xs font-semibold">
            Added to your credits · balance {formatPkr(result.balance)}
          </span>
          <span className="block text-[11px] text-amber-900/80">
            Today {formatPkr(result.todayEarned)} of {formatPkr(result.dailyCap)} · month {formatPkr(result.monthEarned)} of{" "}
            {formatPkr(result.monthlyCap)}
          </span>
        </span>
      </motion.div>
    );
  }
  const notes = {
    guest: (
      <>
        <Sparkles size={18} className="mx-auto text-amber-500" aria-hidden="true" />
        <p className="mt-1 text-sm font-semibold text-ink">
          You won {formatPkr(settings.perStage)}! Sign in to keep it next time.
        </p>
        <Link
          href={`/account?next=/play/${slug}`}
          className="mt-2 inline-flex h-9 items-center rounded-full bg-amber-300 px-4 font-display text-sm font-bold text-amber-950 hover:brightness-105"
        >
          Sign in / Create account
        </Link>
      </>
    ),
    month: (
      <p className="text-sm font-semibold text-ink">
        You collected this month&apos;s {formatPkr(settings.monthlyCap)}! 🎉 New coins from the 1st of next month.
      </p>
    ),
    cap: <p className="text-sm font-semibold text-ink">You collected today&apos;s {formatPkr(settings.dailyCap)}. Come back tomorrow for more coins!</p>,
    already: <p className="text-sm font-semibold text-ink">This stage already paid you today. Try the next stage to earn more!</p>,
    off: <p className="text-sm font-semibold text-ink">Rewards are paused right now, but that was great playing!</p>,
    error: <p className="text-sm font-semibold text-rose-700">{result.message}</p>,
  };
  return <div className="rounded-2xl bg-canvas p-3 ring-1 ring-line">{notes[result.kind] || notes.off}</div>;
}
