import { targetFor, timeFor } from "./core/levels";

/**
 * Play & Earn games: the same list as the website (frontend/src/components/games/rules.js).
 * The games run natively in the app from the shared core (./core): same stages, targets and clocks.
 */
export const GAMES = {
  run: {
    slug: "run",
    title: "Masti Run",
    tagline: "Run, jump and stomp through the toy shop. Grab the coins!",
    how: [
      "Hold ◀ ▶ to run. Press Jump (or tap the board); hold it to jump higher.",
      "Grab coins, bump 🎁 gift boxes from below and stomp wind-up toys for +1. Springs throw you up high.",
      "Reach the flag with enough coins before the clock runs out. Pits, spikes and toys cost a heart: 3 hearts.",
    ],
    stages: 5,
    target: (stage) => targetFor("run", stage),
    seconds: (stage) => timeFor("run", stage),
    goalShort: (n) => `${n} coins`,
    goal: (n) => `grab ${n} coins`,
    stageNames: [
      "Toy Town",
      "Bouncy Hills",
      "Spike Alley",
      "Paper Sky",
      "Midnight Mall",
    ],
    tone: { from: "#f43f5e", to: "#f59e0b", soft: "#ffe4e6", ink: "#9f1239" },
  },
  plane: {
    slug: "plane",
    title: "Sky Patrol",
    tagline: "Fly your jet, it fires by itself. Clear the sky!",
    how: [
      "Slide your finger anywhere on the sky: the jet follows.",
      "It fires on its own. Grab ⭐ stars for double shots. Beat the clock!",
      "Dodge drones and their shots (red divers chase you). 3 hearts.",
    ],
    stages: 5,
    target: (stage) => targetFor("plane", stage),
    seconds: (stage) => timeFor("plane", stage),
    goalShort: (n) => `Hit ${n}`,
    goal: (n) => `hit ${n}`,
    stageNames: [
      "Morning Clouds",
      "Drone Squad",
      "Laser Rain",
      "Night Raid",
      "Storm Boss",
    ],
    tone: { from: "#4f46e5", to: "#ec4899", soft: "#eef0ff", ink: "#3730a3" },
  },
};

export const GAME_LIST = [GAMES.run, GAMES.plane];

/** Same key the website uses, so stages unlocked show on the app's hub. */
export const PROGRESS_KEY = "mastimall-game-progress";
