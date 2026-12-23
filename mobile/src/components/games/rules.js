import { targetFor, timeFor } from "./core/levels";

/**
 * Play & Earn games: the same list as the website (frontend/src/components/games/rules.js).
 * The games run natively in the app from the shared core (./core): same stages, targets and clocks.
 */
export const GAMES = {
  tank: {
    slug: "tank",
    title: "Tank Blast",
    tagline: "Tap the sky to aim. Pop every balloon and UFO!",
    how: [
      "Touch the sky: your tank aims there and keeps firing while you hold.",
      "Move with the ◀ ▶ buttons at the bottom.",
      "Beat the clock! White-ringed targets need 2 hits. Dodge the bombs: 3 hearts.",
    ],
    stages: 5,
    target: (stage) => targetFor("tank", stage),
    seconds: (stage) => timeFor("tank", stage),
    stageNames: ["Balloon Park", "Windy Hills", "UFO Alert", "Bomb Storm", "Boss Sky"],
    tone: { from: "#0f766e", to: "#22c55e", soft: "#dcfce7", ink: "#065f46" },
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
    stageNames: ["Morning Clouds", "Drone Squad", "Laser Rain", "Night Raid", "Storm Boss"],
    tone: { from: "#4f46e5", to: "#ec4899", soft: "#eef0ff", ink: "#3730a3" },
  },
};

export const GAME_LIST = [GAMES.tank, GAMES.plane];

/** Same key the website uses, so stages unlocked show on the app's hub. */
export const PROGRESS_KEY = "mastimall-game-progress";
