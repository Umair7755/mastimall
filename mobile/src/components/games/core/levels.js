/**
 * Difficulty of every stage. SHARED CORE: the same file is in frontend/src/components/games/core and
 * mobile/src/components/games/core; change both together.
 * `target` (hits, or coins in Masti Run, to clear) MUST match backend/src/mall/lib/rewards.js (GAME_RULES): the server only pays a
 * stage when the hits reach it.
 *
 * Every stage has a clock: clear the target before it runs out. Stage 1 is already a real fight and each
 * stage after it is faster, busier and meaner than the one before.
 */
export const LEVELS = {
  run: [
    // stage 1: gaps, hills and wind-up toy cars from the start
    { target: 26, time: 45, seed: 148, length: 95, gap: [1, 2], enemy: 0.6, enemies: ["car"], enemySpeed: 70, moverSpeed: 0, chunks: ["run", "run", "gap", "gap", "step", "blocks", "stairs"] },
    // stage 2: wider gaps, bouncing balls, springs to high coins
    { target: 32, time: 50, seed: 253, length: 110, gap: [1, 3], enemy: 0.7, enemies: ["car", "car", "ball"], enemySpeed: 80, moverSpeed: 0, chunks: ["run", "gap", "gap", "step", "blocks", "stairs", "spring"] },
    // stage 3: spikes and moving planks over big pits
    { target: 34, time: 55, seed: 231, length: 125, gap: [2, 3], enemy: 0.75, enemies: ["car", "ball"], enemySpeed: 90, moverSpeed: 80, chunks: ["run", "gap", "gap", "step", "blocks", "stairs", "spring", "spikes", "spikes", "mover"] },
    // stage 4: paper planes swoop in, everything faster
    { target: 40, time: 60, seed: 187, length: 140, gap: [2, 3], enemy: 0.8, enemies: ["car", "ball", "bird"], enemySpeed: 100, moverSpeed: 95, pairs: true, chunks: ["run", "gap", "gap", "step", "blocks", "stairs", "spring", "spikes", "spikes", "mover", "mover"] },
    // stage 5: the longest, busiest run
    { target: 42, time: 65, seed: 175, length: 155, gap: [2, 3], enemy: 0.9, enemies: ["car", "ball", "bird", "bird"], enemySpeed: 112, moverSpeed: 110, pairs: true, chunks: ["run", "gap", "gap", "gap", "step", "blocks", "stairs", "spring", "spikes", "spikes", "mover", "mover"] },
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
  const list = LEVELS[game] || LEVELS.plane;
  return list[Math.max(0, Math.min(list.length - 1, stage - 1))];
}

export function targetFor(game, stage) {
  return levelFor(game, stage).target;
}

export function timeFor(game, stage) {
  return levelFor(game, stage).time;
}
