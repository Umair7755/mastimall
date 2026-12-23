/**
 * Difficulty of every stage. SHARED CORE: the same file is in frontend/src/components/games/core and
 * mobile/src/components/games/core; change both together.
 * `target` (hits to clear) MUST match backend/src/mall/lib/rewards.js (GAME_RULES): the server only pays a
 * stage when the hits reach it.
 *
 * Every stage has a clock: clear the target before it runs out. Stage 1 is already a real fight and each
 * stage after it is faster, busier and meaner than the one before.
 */
export const LEVELS = {
  tank: [
    // stage 1: balloons, paper planes and bombing UFOs from the start
    { target: 20, time: 45, speed: 1.35, most: 6, spawnEvery: 0.95, types: ["balloon", "balloon", "balloon", "plane", "ufo"], armored: 0, ufoBombEvery: [1.4, 2.3], skyBombEvery: null, twinBombs: false },
    // stage 2: bombs start falling from the sky too, some armoured targets (2 hits)
    { target: 26, time: 50, speed: 1.6, most: 7, spawnEvery: 0.82, types: ["balloon", "balloon", "plane", "plane", "ufo", "ufo"], armored: 0.15, ufoBombEvery: [1.2, 2.0], skyBombEvery: [2.4, 3.4], twinBombs: false },
    { target: 32, time: 55, speed: 1.85, most: 8, spawnEvery: 0.72, types: ["balloon", "plane", "plane", "ufo", "ufo"], armored: 0.25, ufoBombEvery: [1.05, 1.8], skyBombEvery: [1.8, 2.8], twinBombs: false },
    // stage 4: UFOs drop bombs in pairs
    { target: 38, time: 60, speed: 2.1, most: 9, spawnEvery: 0.62, types: ["balloon", "plane", "plane", "ufo", "ufo", "ufo"], armored: 0.35, ufoBombEvery: [0.95, 1.6], skyBombEvery: [1.3, 2.2], twinBombs: true },
    // stage 5: everything at once
    { target: 45, time: 65, speed: 2.35, most: 10, spawnEvery: 0.55, types: ["balloon", "plane", "plane", "plane", "ufo", "ufo", "ufo"], armored: 0.45, ufoBombEvery: [0.85, 1.4], skyBombEvery: [1.0, 1.8], twinBombs: true },
  ],
  plane: [
    // stage 1: tough (2-hit) and shooting drones from the start
    { target: 24, time: 45, speed: 1.35, most: 7, spawnEvery: 0.8, kinds: ["basic", "basic", "tough", "shooter"], shootEvery: [1.4, 2.2], spread: 1, starEvery: [11, 15] },
    { target: 30, time: 50, speed: 1.6, most: 8, spawnEvery: 0.7, kinds: ["basic", "tough", "shooter", "shooter"], shootEvery: [1.2, 2.0], spread: 1, starEvery: [12, 16] },
    // stage 3: shooters fire three-way bursts
    { target: 36, time: 55, speed: 1.85, most: 9, spawnEvery: 0.6, kinds: ["basic", "tough", "tough", "shooter", "shooter"], shootEvery: [1.1, 1.8], spread: 3, starEvery: [13, 17] },
    // stage 4: divers that chase your jet
    { target: 42, time: 60, speed: 2.1, most: 10, spawnEvery: 0.52, kinds: ["basic", "tough", "tough", "shooter", "shooter", "diver"], shootEvery: [1.0, 1.6], spread: 3, starEvery: [14, 18] },
    // stage 5: storm
    { target: 50, time: 65, speed: 2.35, most: 11, spawnEvery: 0.45, kinds: ["tough", "tough", "shooter", "shooter", "shooter", "diver", "diver"], shootEvery: [0.9, 1.4], spread: 3, starEvery: [15, 20] },
  ],
};

export function levelFor(game, stage) {
  const list = LEVELS[game] || LEVELS.tank;
  return list[Math.max(0, Math.min(list.length - 1, stage - 1))];
}

export function targetFor(game, stage) {
  return levelFor(game, stage).target;
}

export function timeFor(game, stage) {
  return levelFor(game, stage).time;
}
