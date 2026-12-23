/**
 * Shared game helpers: the fixed world (W × H), maths, particles and a few drawing helpers.
 * SHARED CORE: the same file is in frontend/src/components/games/core and mobile/src/components/games/core.
 * It uses only the Canvas 2D drawing calls (fillRect, arc, ellipse, roundRect, gradients, text...), so the
 * website draws it on a <canvas> and the app draws it with Skia through a small adapter.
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

/** No-op sounds; each platform passes its own (web audio on the site, haptics in the app). */
export const SILENT = { cannon() {}, shoot() {}, jump() {}, pop() {}, hurt() {}, boom() {}, star() {}, win() {}, lose() {}, coin() {}, tick() {} };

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
      // Keep phones smooth: old sparks go first.
      if (list.length > 260) list.splice(0, list.length - 260);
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
  g.moveTo(x + 20 * s + 22 * s, y - 10 * s);
  g.arc(x + 20 * s, y - 10 * s, 22 * s, 0, Math.PI * 2);
  g.moveTo(x + 44 * s + 18 * s, y);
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

/** The round clock, drawn on the board (top centre, under the score bar): turns red in the last 10 s. */
export function drawClock(g, seconds, total) {
  const left = Math.max(0, Math.ceil(seconds));
  const danger = left <= 10;
  const x = W / 2;
  const y = 114;
  g.globalAlpha = 0.92;
  g.fillStyle = danger ? "#e11d48" : "rgba(15,23,42,0.55)";
  roundRect(g, x - 40, y - 17, 80, 34, 17);
  g.fill();
  // ring showing time left
  g.strokeStyle = "rgba(255,255,255,0.35)";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(x - 22, y, 8, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "#ffffff";
  g.beginPath();
  g.arc(x - 22, y, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, seconds / total));
  g.stroke();
  g.globalAlpha = 1;
  g.font = "800 18px Fredoka, system-ui, sans-serif";
  g.textAlign = "center";
  g.fillStyle = "#ffffff";
  g.fillText(`${left}s`, x + 10, y + 6);
}
