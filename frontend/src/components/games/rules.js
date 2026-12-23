import { targetFor, timeFor } from "@/components/games/core/levels";

/**
 * Play & Earn games. Targets and clocks live in core/levels.js (shared with the app); targets MUST match
 * backend/src/mall/lib/rewards.js (GAME_RULES): the server only pays a stage when the hits reach them.
 */
export const GAMES = {
  tank: {
    slug: "tank",
    title: "Tank Blast",
    tagline: "Tap the sky to aim. Pop every balloon and UFO!",
    how: [
      "Tap or click the sky: your tank aims and fires there.",
      "Move with ← → (keyboard or the on-screen buttons). Hold Space to keep firing.",
      "Beat the clock! Armoured targets (white ring) need 2 hits. Dodge the bombs: you have 3 hearts.",
    ],
    stages: 5,
    target: (stage) => targetFor("tank", stage),
    seconds: (stage) => timeFor("tank", stage),
    stageNames: ["Balloon Park", "Windy Hills", "UFO Alert", "Bomb Storm", "Boss Sky"],
    tone: {
      from: "#0f766e",
      to: "#22c55e",
      soft: "#dcfce7",
      ink: "#065f46",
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
    stageNames: ["Morning Clouds", "Drone Squad", "Laser Rain", "Night Raid", "Storm Boss"],
    tone: {
      from: "#4f46e5",
      to: "#ec4899",
      soft: "#eef0ff",
      ink: "#3730a3",
    },
  },
};

export const GAME_LIST = [GAMES.tank, GAMES.plane];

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
