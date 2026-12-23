import { sfx } from "@/components/games/sound";
import { mountCore } from "@/components/games/engine";
import { createTankCore } from "@/components/games/core/tank";

const KEYS = {
  ArrowLeft: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  d: "right",
  D: "right",
  " ": "fire",
  ArrowUp: "fire",
  w: "fire",
  W: "fire",
  // ↓ tilts the turret back to straight up
  ArrowDown: "reset-aim",
  s: "reset-aim",
  S: "reset-aim",
};

/** Tank Blast on the website: the shared core (./core/tank.js) on a <canvas>. */
export function createTankGame(canvas, options) {
  return mountCore(canvas, createTankCore({ ...options, sfx }), KEYS);
}
