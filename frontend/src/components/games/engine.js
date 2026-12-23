/**
 * Website game loop: a fixed-size world (W × H) scaled to fit the <canvas>, a frame loop that pauses itself
 * when the tab is hidden, and pointer → world coordinates. The game rules and drawing live in ./core
 * (shared with the mobile app, which draws the same core with Skia).
 */
import { H, W } from "@/components/games/core/engine";

export * from "@/components/games/core/engine";

/**
 * Canvas + loop. `update(dt)` and `draw(g)` are called every frame with the world already scaled.
 * Returns controls: { toWorld(event), setPaused(bool), destroy() }.
 */
export function createStage(canvas, { update, draw }) {
  const g = canvas.getContext("2d");
  let scale = 1;
  let offX = 0;
  let offY = 0;
  let frame = 0;
  let last = 0;
  let paused = false;
  let hidden = false;

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(box.width * dpr));
    canvas.height = Math.max(1, Math.round(box.height * dpr));
    scale = Math.min(box.width / W, box.height / H);
    offX = (box.width - W * scale) / 2;
    offY = (box.height - H * scale) / 2;
    g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
  }

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  resize();

  function onVisibility() {
    hidden = document.hidden;
    last = performance.now();
  }
  document.addEventListener("visibilitychange", onVisibility);

  function tick(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!paused && !hidden) update(dt);
    g.save();
    g.clearRect(-offX / scale, -offY / scale, canvas.width, canvas.height);
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    draw(g);
    g.restore();
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);

  return {
    toWorld(event) {
      const box = canvas.getBoundingClientRect();
      return { x: (event.clientX - box.left - offX) / scale, y: (event.clientY - box.top - offY) / scale };
    },
    setPaused(value) {
      paused = Boolean(value);
      last = performance.now();
    },
    destroy() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

/**
 * Hook a shared game core up to a <canvas>: frame loop, pointer, keyboard.
 * keyMap: keyboard key → core key name.
 */
export function mountCore(canvas, core, keyMap) {
  const stage = createStage(canvas, { update: core.update, draw: core.draw });
  function onDown(event) {
    event.preventDefault();
    canvas.setPointerCapture?.(event.pointerId);
    core.pointerDown(stage.toWorld(event));
  }
  function onMove(event) {
    core.pointerMove(stage.toWorld(event));
  }
  function onUp() {
    core.pointerUp();
  }
  function onKey(event, down) {
    const name = keyMap[event.key];
    if (!name) return;
    event.preventDefault();
    core.key(name, down);
  }
  const keyDown = (event) => onKey(event, true);
  const keyUp = (event) => onKey(event, false);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  return {
    input: core.input,
    setPaused(value) {
      stage.setPaused(value);
      core.release();
    },
    destroy() {
      stage.destroy();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
    },
  };
}
