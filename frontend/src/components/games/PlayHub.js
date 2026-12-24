"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Clock, Coins, Gamepad2, Gift, Play, ShoppingBag, Sparkles, Trophy } from "@/components/icons";
import { GAME_LIST } from "@/components/games/rules";
import { GameArt } from "@/components/games/GameArt";
import { useGameProgress, useRewards } from "@/components/games/useRewards";
import { formatPkr } from "@/lib/format";
import { cn } from "@/lib/cn";

/** History rows keep their game name, including Tank Blast (retired). */
const GAME_NAMES = { run: "Masti Run", plane: "Sky Patrol", tank: "Tank Blast" };

const HERO_STARS = [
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

const COINS = [
  { left: "8%", top: "68%", size: 34, delay: 0 },
  { left: "86%", top: "18%", size: 40, delay: 0.6 },
  { left: "78%", top: "74%", size: 26, delay: 1.2 },
  { left: "18%", top: "14%", size: 24, delay: 1.8 },
];

function Coin({ size }) {
  return (
    <span
      className="grid place-items-center rounded-full bg-gradient-to-br from-amber-200 via-amber-300 to-amber-500 font-display font-black text-amber-900 shadow-[0_4px_0_#b45309] ring-2 ring-amber-100"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      Rs
    </span>
  );
}

export function PlayHub() {
  const reduce = useReducedMotion();
  const rewards = useRewards();
  const progress = useGameProgress();
  const { settings } = rewards;
  const stagesForCap = Math.max(1, Math.ceil(settings.dailyCap / Math.max(1, settings.perStage)));

  return (
    <div className="pb-16">
      {/* ---------- hero ---------- */}
      <section className="relative overflow-hidden bg-[radial-gradient(120%_90%_at_50%_0%,#6d28d9_0%,#312e81_45%,#1e1b4b_100%)] text-white">
        {HERO_STARS.map(([left, top, r]) => (
          <span
            key={`${left}-${top}`}
            className="absolute rounded-full bg-white/80"
            style={{ left: `${left}%`, top: `${top}%`, width: r * 2, height: r * 2 }}
            aria-hidden="true"
          />
        ))}
        {COINS.map((coin) => (
          <motion.span
            key={coin.left}
            className="absolute hidden sm:block"
            style={{ left: coin.left, top: coin.top }}
            animate={reduce ? undefined : { y: [0, -12, 0], rotate: [0, 8, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut", delay: coin.delay }}
            aria-hidden="true"
          >
            <Coin size={coin.size} />
          </motion.span>
        ))}

        <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-8 sm:pb-28 sm:pt-12">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-amber-200 ring-1 ring-white/20 backdrop-blur">
              <Gamepad2 size={14} aria-hidden="true" />
              Masti Arcade
            </span>
            <h1 className="mt-3 font-display text-[40px] font-bold leading-[1.02] sm:text-6xl">
              Play &amp; <span className="bg-gradient-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-transparent">Earn</span>
            </h1>
            <p className="mx-auto mt-3 max-w-md text-[15px] text-white/85 sm:text-lg">
              Clear a stage, win <b className="text-amber-200">{formatPkr(settings.perStage)}</b> credit. Spend your coins on real toys!
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              {GAME_LIST.map((game) => (
                <Link
                  key={game.slug}
                  href={`/play/${game.slug}`}
                  className="inline-flex h-12 items-center gap-2 rounded-2xl px-5 font-display text-base font-bold text-white shadow-[0_5px_0_rgba(0,0,0,0.25)] transition hover:brightness-110 active:translate-y-[3px] active:shadow-[0_2px_0_rgba(0,0,0,0.25)]"
                  style={{ background: `linear-gradient(135deg, ${game.tone.from}, ${game.tone.to})` }}
                >
                  <Play size={18} className="fill-current" aria-hidden="true" />
                  {game.title}
                </Link>
              ))}
            </div>
          </div>
        </div>
        {/* hills */}
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full sm:h-16" aria-hidden="true">
          <path d="M0 50 Q240 0 480 40 T960 36 T1440 30 V80 H0Z" fill="var(--color-canvas, #f8fafc)" />
        </svg>
      </section>

      <div className="relative mx-auto -mt-16 max-w-6xl px-4 sm:-mt-20">
        <Wallet rewards={rewards} stagesForCap={stagesForCap} reduce={reduce} />

        {/* ---------- games ---------- */}
        <h2 className="mt-8 font-display text-2xl font-bold text-ink sm:text-3xl">Pick your game</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {GAME_LIST.map((game) => (
            <GameCard
              key={game.slug}
              game={game}
              cleared={progress[game.slug] || 0}
              paid={(rewards.summary?.clearedToday || []).filter((row) => row.game === game.slug).map((row) => row.stage)}
              reduce={reduce}
            />
          ))}
        </div>

        {/* ---------- how it works ---------- */}
        <h2 className="mt-10 font-display text-2xl font-bold text-ink sm:text-3xl">How it works</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            [Gamepad2, "Play a stage", "Pick Masti Run or Sky Patrol and reach the target before the clock or your 3 hearts run out.", "bg-indigo-100 text-indigo-700"],
            [Coins, `Win ${formatPkr(settings.perStage)}`, `Each stage pays once a day: up to ${formatPkr(settings.dailyCap)} a day and ${formatPkr(settings.monthlyCap)} a month. Sign in so we can save your coins.`, "bg-amber-100 text-amber-700"],
            [ShoppingBag, "Save on toys", `At checkout, credits pay up to ${settings.maxPercent}% of an order of ${formatPkr(settings.minOrder)} or more.`, "bg-emerald-100 text-emerald-700"],
          ].map(([Icon, title, text, tone], i) => (
            <li key={title} className="relative rounded-3xl border border-line/70 bg-white p-4 shadow-soft">
              <span className="absolute right-4 top-3 font-display text-4xl font-black text-ink/5">{i + 1}</span>
              <span className={cn("grid h-11 w-11 place-items-center rounded-2xl", tone)}>
                <Icon size={22} aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-display text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">{text}</p>
            </li>
          ))}
        </ol>

        {rewards.status === "ready" && rewards.summary.history?.length ? <History rows={rewards.summary.history} /> : null}

        <p className="mt-8 rounded-2xl bg-white/70 p-4 text-xs leading-relaxed text-ink-muted ring-1 ring-line/70">
          <b className="text-ink">The small print, for parents:</b> credits are store credit, not cash. A child can win up to {formatPkr(settings.monthlyCap)} a month (one limit per phone number). Credits last {settings.expiryDays} days,
          can pay up to {settings.maxPercent}% of the products in an order of {formatPkr(settings.minOrder)} or more, and come back if an
          order is cancelled. One account per child please. Games run in the browser with no ads and no downloads.
        </p>
      </div>
    </div>
  );
}

function Wallet({ rewards, stagesForCap, reduce }) {
  const { settings } = rewards;
  if (rewards.status === "loading") {
    return <div className="skeleton h-[148px] rounded-[28px] shadow-soft" />;
  }
  if (rewards.status === "unavailable") {
    return (
      <div className="flex items-center gap-4 rounded-[28px] border border-line/70 bg-white p-5 shadow-soft">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-canvas text-ink-muted">
          <Coins size={28} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-xl font-bold text-ink">Coins are taking a short break</p>
          <p className="mt-0.5 text-sm text-ink-muted">You are signed in. The games work, and your credits will show here again soon.</p>
        </div>
      </div>
    );
  }
  if (rewards.status !== "ready") {
    return (
      <div className="flex flex-col items-start gap-4 rounded-[28px] border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-white p-5 shadow-soft sm:flex-row sm:items-center">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-amber-300 text-amber-950 shadow-[0_4px_0_#d97706]">
          <Gift size={28} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-bold text-ink">Save your coins</p>
          <p className="mt-0.5 text-sm text-ink-muted">
            Anyone can play. Sign in (or make a free account) so every {formatPkr(settings.perStage)} you win is kept for your next toy.
          </p>
        </div>
        <Link
          href="/account?next=/play"
          className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-brand px-5 font-display text-base font-bold text-white shadow-[0_5px_0_#312e81] transition hover:bg-brand-dark active:translate-y-[3px] active:shadow-[0_2px_0_#312e81] sm:w-auto"
        >
          Sign in to earn
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    );
  }
  const { balance, todayEarned, expiringSoon } = rewards.summary;
  const monthEarned = rewards.summary.monthEarned ?? 0;
  const monthFull = monthEarned >= settings.monthlyCap;
  const monthPercent = Math.min(100, Math.round((monthEarned / Math.max(1, settings.monthlyCap)) * 100));
  const capPercent = Math.min(100, Math.round((todayEarned / Math.max(1, settings.dailyCap)) * 100));
  const coinsToday = Math.min(stagesForCap, Math.floor(todayEarned / Math.max(1, settings.perStage)));
  return (
    <div className="grid gap-4 rounded-[28px] border border-white bg-white p-4 shadow-[0_18px_50px_-24px_rgba(49,46,129,0.45)] sm:grid-cols-[auto_minmax(0,1fr)] sm:p-5">
      <div className="flex items-center gap-3 rounded-3xl bg-gradient-to-br from-amber-300 to-amber-400 p-4 pr-6 text-amber-950 shadow-[0_6px_0_#d97706]">
        <Coin size={52} />
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-900/80">My credits</p>
          <p className="font-display text-3xl font-black leading-none tabular-nums">{formatPkr(balance)}</p>
        </div>
      </div>
      <div className="min-w-0 self-center">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-display text-base font-semibold text-ink">Today&apos;s coins</p>
          <p className="text-sm font-semibold tabular-nums text-ink-muted">
            {formatPkr(todayEarned)} / {formatPkr(settings.dailyCap)}
          </p>
        </div>
        <div className="mt-2 flex gap-1.5" aria-hidden="true">
          {Array.from({ length: stagesForCap }, (_, i) => (
            <motion.span
              key={i}
              initial={reduce ? false : { scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: i * 0.06 }}
              className={cn(
                "grid h-9 flex-1 place-items-center rounded-xl font-display text-xs font-bold",
                i < coinsToday ? "bg-amber-300 text-amber-950 shadow-[0_3px_0_#d97706]" : "bg-canvas text-ink-muted ring-1 ring-line"
              )}
            >
              {i < coinsToday ? <Check size={16} strokeWidth={3} /> : `+${settings.perStage}`}
            </motion.span>
          ))}
        </div>
        <p className="sr-only">{capPercent}% of today&apos;s coins collected.</p>
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-ink">This month</span>
            <span className="font-semibold tabular-nums text-ink-muted">
              {formatPkr(monthEarned)} / {formatPkr(settings.monthlyCap)}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-canvas ring-1 ring-line" aria-hidden="true">
            <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-pink-500" style={{ width: `${monthPercent}%` }} />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
          {monthFull ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <Trophy size={13} aria-hidden="true" /> This month&apos;s {formatPkr(settings.monthlyCap)} collected! New coins from the 1st.
            </span>
          ) : todayEarned >= settings.dailyCap ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <Trophy size={13} aria-hidden="true" /> All of today&apos;s coins collected. See you tomorrow!
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <Sparkles size={13} className="text-amber-500" aria-hidden="true" />
              {formatPkr(settings.dailyCap - todayEarned)} more to win today
            </span>
          )}
          {expiringSoon > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
              <Clock size={13} aria-hidden="true" /> {formatPkr(expiringSoon)} ends in 7 days
            </span>
          ) : null}
          {balance > 0 ? (
            <Link href="/" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
              Shop with credits <ArrowRight size={13} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function GameCard({ game, cleared, paid, reduce }) {
  return (
    <motion.article
      whileHover={reduce ? undefined : { y: -4 }}
      className="group relative overflow-hidden rounded-[28px] p-5 text-white shadow-[0_18px_40px_-20px_rgba(15,23,42,0.5)]"
      style={{ background: `linear-gradient(140deg, ${game.tone.from}, ${game.tone.to})` }}
    >
      <span className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
      <span className="absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-white/10" aria-hidden="true" />
      <div className="relative flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/75">{game.stages} stages</p>
          <h3 className="mt-0.5 font-display text-[28px] font-bold leading-tight">{game.title}</h3>
          <p className="mt-1 text-sm text-white/90">{game.tagline}</p>
        </div>
        <motion.div
          animate={reduce ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          className="shrink-0"
        >
          <GameArt slug={game.slug} className="h-24 w-24 drop-shadow-lg sm:h-28 sm:w-28" />
        </motion.div>
      </div>

      <div className="relative mt-4 flex gap-1.5" aria-label={`${cleared} of ${game.stages} stages cleared`}>
        {Array.from({ length: game.stages }, (_, i) => i + 1).map((number) => (
          <span
            key={number}
            title={game.stageNames[number - 1]}
            className={cn(
              "relative grid h-9 flex-1 place-items-center rounded-xl font-display text-sm font-bold",
              number <= cleared ? "bg-white text-ink" : number === cleared + 1 ? "bg-white/30 text-white ring-2 ring-white" : "bg-black/15 text-white/60"
            )}
          >
            {number}
            {paid.includes(number) ? (
              <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-amber-300 text-amber-950 ring-2 ring-white">
                <Check size={10} strokeWidth={3} aria-hidden="true" />
              </span>
            ) : null}
          </span>
        ))}
      </div>

      <Link
        href={`/play/${game.slug}`}
        className="relative mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white font-display text-base font-bold shadow-[0_5px_0_rgba(0,0,0,0.2)] transition hover:brightness-95 active:translate-y-[3px] active:shadow-[0_2px_0_rgba(0,0,0,0.2)]"
        style={{ color: game.tone.ink }}
      >
        <Play size={18} className="fill-current" aria-hidden="true" />
        {cleared >= game.stages ? "Play again" : cleared > 0 ? `Continue · stage ${cleared + 1}` : "Play now"}
      </Link>
    </motion.article>
  );
}

function History({ rows }) {
  const label = (row) => {
    if (row.kind === "earn") return `Won · ${GAME_NAMES[row.game] || "a game"} stage ${row.stage}`;
    if (row.kind === "spend") return `Used on order ${row.orderNumber || ""}`.trim();
    return `Returned from order ${row.orderNumber || ""}`.trim();
  };
  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl font-bold text-ink">My coin history</h2>
      <ul className="mt-3 divide-y divide-line/70 overflow-hidden rounded-3xl border border-line/70 bg-white shadow-soft">
        {rows.slice(0, 8).map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-semibold text-ink">{label(row)}</span>
              <span className="text-xs text-ink-muted">
                {new Date(row.createdAt).toLocaleDateString("en-PK", { day: "numeric", month: "short" })}
              </span>
            </span>
            <span className={cn("shrink-0 font-display font-bold tabular-nums", row.kind === "spend" ? "text-ink" : "text-emerald-600")}>
              {row.kind === "spend" ? "−" : "+"}
              {formatPkr(row.amount)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
