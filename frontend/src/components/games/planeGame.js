import { sfx } from "@/components/games/sound";
import { mountCore } from "@/components/games/engine";
import { createPlaneCore } from "@/components/games/core/plane";

const KEYS = {
  ArrowLeft: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  d: "right",
  D: "right",
  ArrowUp: "up",
  w: "up",
  W: "up",
  ArrowDown: "down",
  s: "down",
  S: "down",
};

/** Sky Patrol on the website: the shared core (./core/plane.js) on a <canvas>. */
export function createPlaneGame(canvas, options) {
  return mountCore(canvas, createPlaneCore({ ...options, sfx }), KEYS);
}
