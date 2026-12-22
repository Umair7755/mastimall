/**
 * Play & Earn games: the same list as the website (frontend/src/components/games/rules.js).
 * The games themselves run from the website page inside the app, so stage rules and credit stay in one place.
 */
export const GAMES = {
  tank: {
    slug: "tank",
    title: "Tank Blast",
    tagline: "Tap the sky to aim. Pop every balloon and UFO!",
    stages: 5,
    stageNames: ["Balloon Park", "Windy Hills", "UFO Alert", "Bomb Storm", "Boss Sky"],
    tone: { from: "#0f766e", to: "#22c55e", soft: "#dcfce7", ink: "#065f46" },
  },
  plane: {
    slug: "plane",
    title: "Sky Patrol",
    tagline: "Fly your jet, it fires by itself. Clear the sky!",
    stages: 5,
    stageNames: ["Morning Clouds", "Drone Squad", "Laser Rain", "Night Raid", "Storm Boss"],
    tone: { from: "#4f46e5", to: "#ec4899", soft: "#eef0ff", ink: "#3730a3" },
  },
};

export const GAME_LIST = [GAMES.tank, GAMES.plane];

/** Same key the website uses in the game page's storage, so stages unlocked in a game show on the app's hub. */
export const PROGRESS_KEY = "mastimall-game-progress";
