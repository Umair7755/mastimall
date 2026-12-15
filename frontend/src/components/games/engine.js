/**
 * Small shared game core: a fixed-size world (W × H) scaled to fit the canvas, a frame loop that pauses
 * itself when the tab is hidden, pointer → world coordinates, particles and a few drawing helpers.
 * All art is drawn in code in the Masti Mall colours (no image files).
 */
export const W = 450;
export const H = 700;

export const COLORS = {
  brand: "#4f46e5",
  brandDark: "#312e81",
  sun: "#fbbf24",
  coral: "#fb7185",
  pink: "#ec4899",
  teal: "#14b8a6",
  green: "#22c55e",
  ink: "#0f172a",
  white: "#ffffff",
  party: ["#4f46e5", "#fbbf24", "#fb7185", "#22c55e", "#38bdf8", "#a855f7"],
};

export function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function hit(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = (a.r || 0) + (b.r || 0);
  return dx * dx + dy * dy < r * r;
}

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

/** Confetti / smoke / sparks. */
export function createParticles() {
  const list = [];
  return {
    burst(x, y, { count = 14, colors = COLORS.party, speed = 180, size = 4, life = 0.7, gravity = 260 } = {}) {
      for (let i = 0; i < count; i += 1) {
        const angle = rand(0, Math.PI * 2);
        const v = rand(speed * 0.35, speed);
        list.push({
          x,
          y,
          vx: Math.cos(angle) * v,
          vy: Math.sin(angle) * v - speed * 0.3,
          size: rand(size * 0.6, size * 1.4),
          color: pick(colors),
          life,
          age: 0,
          gravity,
          spin: rand(-8, 8),
          rot: rand(0, 6),
        });
      }
    },
    text(x, y, label, color = COLORS.sun) {
      list.push({ x, y, vx: 0, vy: -60, label, color, life: 0.8, age: 0, gravity: 0, size: 0 });
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          list.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += (p.spin || 0) * dt;
      }
    },
    draw(g) {
      for (const p of list) {
        const alpha = 1 - p.age / p.life;
        g.globalAlpha = alpha;
        if (p.label) {
          g.font = "800 20px Fredoka, system-ui, sans-serif";
          g.textAlign = "center";
          g.lineWidth = 4;
          g.strokeStyle = "rgba(15,23,42,0.55)";
          g.strokeText(p.label, p.x, p.y);
          g.fillStyle = p.color;
          g.fillText(p.label, p.x, p.y);
        } else {
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.fillStyle = p.color;
          g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
          g.restore();
        }
      }
      g.globalAlpha = 1;
    },
  };
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

export function drawCloud(g, x, y, s, alpha = 0.9) {
  g.globalAlpha = alpha;
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(x, y, 18 * s, 0, Math.PI * 2);
  g.arc(x + 20 * s, y - 10 * s, 22 * s, 0, Math.PI * 2);
  g.arc(x + 44 * s, y, 18 * s, 0, Math.PI * 2);
  g.rect(x, y, 44 * s, 18 * s);
  g.fill();
  g.globalAlpha = 1;
}

export function drawStar(g, x, y, r, color = COLORS.sun) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    g.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
  }
  g.closePath();
  g.fill();
}

/** Sky gradient per stage: morning → afternoon → sunset → dusk → night. */
export function skyFor(stage) {
  return [
    ["#7dd3fc", "#e0f2fe"],
    ["#60a5fa", "#fde68a"],
    ["#f472b6", "#fed7aa"],
    ["#6d28d9", "#f9a8d4"],
    ["#1e1b4b", "#4338ca"],
  ][Math.max(0, Math.min(4, stage - 1))];
}
