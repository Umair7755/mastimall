import { targetFor, timeFor } from "@/components/games/core/levels";

/**
 * Play & Earn games. Targets and clocks live in core/levels.js (shared with the app); targets MUST match
 * backend/src/mall/lib/rewards.js (GAME_RULES): the server only pays a stage when the hits (coins in Masti Run) reach them.
 */
export const GAMES = {
  run: {
    slug: "run",
    title: "Masti Run",
    tagline: "Run, jump and stomp through the toy shop. Grab the coins!",
    how: [
      "Run with ← → (keyboard or the on-screen buttons). Jump with Space, ↑ or the Jump button; hold it to jump higher.",
      "Grab coins, bump 🎁 gift boxes from below and stomp wind-up toys for +1. Springs throw you up high.",
      "Reach the flag with enough coins before the clock runs out. Pits, spikes and toys cost a heart: you have 3.",
    ],
    stages: 5,
    target: (stage) => targetFor("run", stage),
    seconds: (stage) => timeFor("run", stage),
    /** Short goal for chips ("26 coins") and the long one for the countdown ("grab 26 coins"). */
    goalShort: (n) => `${n} coins`,
    goal: (n) => `grab ${n} coins`,
    stageNames: ["Toy Town", "Bouncy Hills", "Spike Alley", "Paper Sky", "Midnight Mall"],
    tone: {
      from: "#f43f5e",
      to: "#f59e0b",
      soft: "#ffe4e6",
      ink: "#9f1239",
    },
  },
  plane: {
    slug: "plane",
    title: "Sky Patrol",
    tagline: "Fly your jet, it fires by itself. Clear the sky!",
    how: [
      "Slide your finger anywhere on the sky, or use the ◀ ▶ buttons or arrow keys.",
      "It fires on its own. Grab ⭐ stars for double shots. Beat the clock!",
      "Dodge drones and their shots (red divers chase you). You have 3 hearts.",
    ],
    stages: 5,
    target: (stage) => targetFor("plane", stage),
    seconds: (stage) => timeFor("plane", stage),
    goalShort: (n) => `Hit ${n}`,
    goal: (n) => `hit ${n}`,
    stageNames: ["Morning Clouds", "Drone Squad", "Laser Rain", "Night Raid", "Storm Boss"],
    tone: {
      from: "#4f46e5",
      to: "#ec4899",
      soft: "#eef0ff",
      ink: "#3730a3",
    },
  },
};

export const GAME_LIST = [GAMES.run, GAMES.plane];

/** Stages cleared ever on this device (unlocks the next stage). Rewards are separate and checked on the server. */
const PROGRESS_KEY = "mastimall-game-progress";

export function readProgress() {
  if (typeof window === "undefined") return {};
  try {
    const value = JSON.parse(window.localStorage.getItem(PROGRESS_KEY) || "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

export function saveCleared(game, stage) {
  try {
    const progress = readProgress();
    progress[game] = Math.max(progress[game] || 0, stage);
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    return progress;
  } catch {
    return readProgress();
  }
}
