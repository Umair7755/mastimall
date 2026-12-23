import { sfx } from "@/components/games/sound";
import { mountCore } from "@/components/games/engine";
import { createRunCore } from "@/components/games/core/run";

const KEYS = {
  ArrowLeft: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  d: "right",
  D: "right",
  " ": "jump",
  ArrowUp: "jump",
  w: "jump",
  W: "jump",
};

/** Masti Run on the website: the shared core (./core/run.js) on a <canvas>. */
export function createRunGame(canvas, options) {
  return mountCore(canvas, createRunCore({ ...options, sfx }), KEYS);
}
