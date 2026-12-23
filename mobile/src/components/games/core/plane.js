/**
 * Sky Patrol game logic + drawing, with no browser or app code.
 * SHARED CORE: the same file is in frontend/src/components/games/core and mobile/src/components/games/core.
 *
 * Slide anywhere to fly the jet; it fires by itself. Clear the drones before the clock runs out.
 * Tough drones take 2 hits, shooters aim at you (three-way bursts from stage 3), divers chase you
 * (stage 4+). ⭐ = double shot for 7 s. Touching a drone or a shot costs a heart.
 */
import { COLORS, H, SILENT, W, clamp, createParticles, drawClock, drawCloud, drawStar, hit, pick, rand, roundRect, skyFor } from "./engine";
import { levelFor } from "./levels";

const FIRE_EVERY = 0.18;
const BULLET_SPEED = 720;
const KEY_SPEED = 330;
const DRAG_GAIN = 1.25; // the jet follows the finger from anywhere on the board, a bit faster than the finger

/** Touch / mouse points must be real numbers (a bad one would break the aim for the whole round). */
function validPoint(p) {
  return Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
}

export function createPlaneCore({ stage, target, sfx = SILENT, onHits, onLives, onTime, onEnd }) {
  const level = levelFor("plane", stage);
  const goal = target || level.target;
  const speed = level.speed;
  const particles = createParticles();
  const [skyTop, skyBottom] = skyFor(stage);
  const night = stage >= 4;
  const state = {
    jet: { x: W / 2, y: H - 120, inv: 0, tilt: 0 },
    goal: null,
    dragging: false,
    grab: null,
    keys: { left: false, right: false, up: false, down: false },
    cooldown: 0.3,
    bullets: [],
    drones: [],
    pellets: [],
    powerups: [],
    double: 0,
    spawnIn: 0.5,
    starIn: rand(...level.starEvery),
    hits: 0,
    lives: 3,
    timeLeft: level.time,
    shownSecond: level.time,
    over: false,
    reason: "",
    endIn: 0,
    shake: 0,
    time: 0,
    scroll: 0,
    clouds: Array.from({ length: 6 }, () => ({ x: rand(-20, W), y: rand(0, H), s: rand(0.7, 1.5), v: rand(40, 90) })),
    stars: Array.from({ length: 50 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(0.6, 1.8), t: rand(0, 6) })),
  };

  function spawn() {
    const kind = pick(level.kinds);
    const x = rand(36, W - 36);
    const colors = { tough: "#f97316", shooter: "#a855f7", diver: "#e11d48" };
    state.drones.push({
      kind,
      x,
      baseX: x,
      y: -30,
      vy: rand(75, 110) * speed,
      r: kind === "tough" ? 22 : 18,
      hp: kind === "tough" ? 2 : 1,
      t: rand(0, 6),
      wiggle: rand(25, 60),
      flash: 0,
      color: colors[kind] || pick(["#fb7185", "#38bdf8", "#22c55e"]),
      fireIn: rand(0.5, 1.1),
      diving: false,
    });
  }

  function fire() {
    const jet = state.jet;
    const shots = state.double > 0 ? [-12, 12] : [0];
    for (const dx of shots) state.bullets.push({ x: jet.x + dx, y: jet.y - 30, r: 5 });
    sfx.shoot();
  }

  function end(outcome, reason, delay) {
    state.over = outcome;
    state.reason = reason;
    state.endIn = delay;
  }

  function loseLife(x, y) {
    state.lives -= 1;
    state.jet.inv = 1.3;
    state.shake = 0.4;
    sfx.hurt();
    onLives?.(state.lives);
    particles.burst(x, y, { count: 22, colors: ["#f97316", "#fbbf24", "#ef4444", "#94a3b8"], speed: 220, size: 6, gravity: 80 });
    if (state.lives <= 0) {
      end("lose", "hearts", 1.1);
      sfx.lose();
    }
  }

  function killDrone(index) {
    const d = state.drones[index];
    state.drones.splice(index, 1);
    particles.burst(d.x, d.y, { count: 20, colors: [d.color, COLORS.sun, "#ffffff"], gravity: 60 });
    particles.text(d.x, d.y - 12, "+1");
    sfx.pop();
    if (state.over) return;
    state.hits += 1;
    onHits?.(state.hits);
    if (state.hits >= goal) {
      end("win", "target", 1.3);
      sfx.win();
      for (let k = 0; k < 6; k += 1) particles.burst(rand(60, W - 60), rand(120, 420), { count: 24, speed: 260 });
    }
  }

  function shootAt(d) {
    const jet = state.jet;
    const aim = Math.atan2(jet.y - d.y, jet.x - d.x);
    const v = 200 * speed;
    const angles = level.spread >= 3 ? [aim - 0.28, aim, aim + 0.28] : [aim];
    for (const a of angles) state.pellets.push({ x: d.x, y: d.y + 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 6 });
  }

  function update(dt) {
    state.time += dt;
    state.scroll += dt;
    if (state.endIn > 0) {
      state.endIn -= dt;
      if (state.endIn <= 0) {
        onEnd?.(state.over, state.reason);
        state.endIn = -1;
      }
    }
    for (const c of state.clouds) {
      c.y += c.v * dt;
      if (c.y > H + 40) {
        c.y = -60;
        c.x = rand(-20, W);
      }
    }

    // clock
    if (!state.over) {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      const second = Math.ceil(state.timeLeft);
      if (second !== state.shownSecond) {
        state.shownSecond = second;
        onTime?.(second);
        if (second <= 5 && second > 0) sfx.tick();
      }
      if (state.timeLeft <= 0) {
        end("lose", "time", 1.1);
        sfx.lose();
      }
    }

    // jet movement
    const jet = state.jet;
    const before = jet.x;
    if (state.goal) {
      jet.x += (state.goal.x - jet.x) * Math.min(1, dt * 18);
      jet.y += (state.goal.y - jet.y) * Math.min(1, dt * 18);
    }
    const mx = (state.keys.right ? 1 : 0) - (state.keys.left ? 1 : 0);
    const my = (state.keys.down ? 1 : 0) - (state.keys.up ? 1 : 0);
    jet.x += mx * KEY_SPEED * dt;
    jet.y += my * KEY_SPEED * dt;
    jet.x = clamp(jet.x, 28, W - 28);
    jet.y = clamp(jet.y, 140, H - 40);
    jet.tilt += (clamp((jet.x - before) / Math.max(dt, 0.001) / 600, -0.4, 0.4) - jet.tilt) * Math.min(1, dt * 10);
    jet.inv = Math.max(0, jet.inv - dt);
    state.double = Math.max(0, state.double - dt);

    // auto fire
    state.cooldown -= dt;
    if (state.cooldown <= 0 && state.over !== "lose") {
      fire();
      state.cooldown = FIRE_EVERY;
    }

    // spawn
    if (!state.over) {
      state.spawnIn -= dt;
      if (state.spawnIn <= 0 && state.drones.length < level.most) {
        spawn();
        state.spawnIn = level.spawnEvery * rand(0.7, 1.25);
      }
      state.starIn -= dt;
      if (state.starIn <= 0) {
        state.powerups.push({ x: rand(40, W - 40), y: -20, r: 16, t: 0 });
        state.starIn = rand(...level.starEvery);
      }
    }

    // bullets
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.y -= BULLET_SPEED * dt;
      let gone = b.y < -20;
      for (let j = state.drones.length - 1; j >= 0 && !gone; j -= 1) {
        const d = state.drones[j];
        if (!hit(b, d)) continue;
        gone = true;
        d.hp -= 1;
        d.flash = 0.12;
        if (d.hp <= 0) killDrone(j);
        else particles.burst(b.x, b.y, { count: 5, colors: ["#ffffff", COLORS.sun], speed: 90, gravity: 0, life: 0.3 });
      }
      if (gone) state.bullets.splice(i, 1);
    }

    // drones
    for (let i = state.drones.length - 1; i >= 0; i -= 1) {
      const d = state.drones[i];
      d.t += dt;
      d.flash = Math.max(0, d.flash - dt);
      const flee = state.over === "win" ? -3 : 1;
      if (d.kind === "diver" && !state.over) {
        // drifts down, then locks on to the jet and dives at it
        if (!d.diving && d.y > 150) d.diving = true;
        if (d.diving) {
          d.baseX += clamp(jet.x - d.baseX, -1, 1) * 170 * speed * dt;
          d.vy = Math.min(d.vy + 260 * dt, 340 * speed);
        }
        d.x = clamp(d.baseX + Math.sin(d.t * 5) * 8, 20, W - 20);
      } else {
        d.x = clamp(d.baseX + Math.sin(d.t * 1.6) * d.wiggle, 20, W - 20);
      }
      d.y += d.vy * dt * flee;
      if (d.kind === "shooter" && !state.over && d.y > 30 && d.y < H - 220) {
        d.fireIn -= dt;
        if (d.fireIn <= 0) {
          shootAt(d);
          d.fireIn = rand(...level.shootEvery);
        }
      }
      if (!state.over && jet.inv <= 0 && hit(d, { x: jet.x, y: jet.y, r: 18 })) {
        state.drones.splice(i, 1);
        loseLife(jet.x, jet.y);
        continue;
      }
      if (d.y > H + 40 || d.y < -80) state.drones.splice(i, 1);
    }

    // drone shots
    for (let i = state.pellets.length - 1; i >= 0; i -= 1) {
      const p = state.pellets[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!state.over && jet.inv <= 0 && hit(p, { x: jet.x, y: jet.y, r: 14 })) {
        state.pellets.splice(i, 1);
        loseLife(jet.x, jet.y);
        continue;
      }
      if (p.y > H + 20 || p.y < -20 || p.x < -20 || p.x > W + 20) state.pellets.splice(i, 1);
    }

    // stars
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const s = state.powerups[i];
      s.t += dt;
      s.y += 90 * dt;
      s.x += Math.sin(s.t * 3) * 30 * dt;
      if (hit(s, { x: jet.x, y: jet.y, r: 22 })) {
        state.powerups.splice(i, 1);
        state.double = 7;
        sfx.star();
        particles.burst(jet.x, jet.y, { count: 16, colors: [COLORS.sun, "#ffffff"], gravity: 0 });
        particles.text(jet.x, jet.y - 40, "DOUBLE!", "#ffffff");
        continue;
      }
      if (s.y > H + 30) state.powerups.splice(i, 1);
    }

    state.shake = Math.max(0, state.shake - dt);
    particles.update(dt);
  }

  function drawJet(g) {
    const { x, y, inv, tilt } = state.jet;
    if (state.over === "lose" && state.endIn !== 0) return;
    if (inv > 0 && Math.floor(inv * 10) % 2 === 0) return;
    g.save();
    g.translate(x, y);
    const flame = 14 + Math.sin(state.time * 40) * 5;
    g.fillStyle = "#f97316";
    g.beginPath();
    g.moveTo(-7, 22);
    g.lineTo(0, 22 + flame);
    g.lineTo(7, 22);
    g.fill();
    g.fillStyle = COLORS.sun;
    g.beginPath();
    g.moveTo(-4, 22);
    g.lineTo(0, 22 + flame * 0.6);
    g.lineTo(4, 22);
    g.fill();
    g.scale(1 - Math.abs(tilt) * 0.4, 1);
    g.fillStyle = COLORS.brandDark;
    g.beginPath();
    g.moveTo(0, -6);
    g.lineTo(30, 12);
    g.lineTo(30, 18);
    g.lineTo(0, 10);
    g.lineTo(-30, 18);
    g.lineTo(-30, 12);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(0, 12);
    g.lineTo(13, 24);
    g.lineTo(-13, 24);
    g.closePath();
    g.fill();
    roundRect(g, -9, -30, 18, 54, 9);
    g.fillStyle = COLORS.brand;
    g.fill();
    g.fillStyle = COLORS.sun;
    g.fillRect(-9, 2, 18, 4);
    g.fillStyle = "#bae6fd";
    g.beginPath();
    g.ellipse(0, -14, 5, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.8)";
    g.beginPath();
    g.ellipse(-1.5, -17, 1.6, 3.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = COLORS.coral;
    g.fillRect(-31, 10, 4, 9);
    g.fillRect(27, 10, 4, 9);
    g.restore();
    if (state.double > 0) {
      g.strokeStyle = `rgba(251,191,36,${(0.4 + Math.sin(state.time * 10) * 0.25).toFixed(2)})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, 38, 0, Math.PI * 2);
      g.stroke();
    }
  }

  function drawDrone(g, d) {
    g.save();
    g.translate(d.x, d.y);
    g.strokeStyle = "#334155";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-d.r - 6, -6);
    g.lineTo(d.r + 6, -6);
    g.stroke();
    const spin = Math.abs(Math.sin(d.t * 30));
    g.fillStyle = "rgba(203,213,225,0.85)";
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(side * (d.r + 6), -9, 12 * spin + 2, 2.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = d.flash > 0 ? "#ffffff" : d.color;
    g.beginPath();
    g.arc(0, 0, d.r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(15,23,42,0.25)";
    g.lineWidth = 2;
    g.stroke();
    const angry = d.kind !== "basic";
    for (const side of [-1, 1]) {
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(side * 6, 1, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = COLORS.ink;
      g.beginPath();
      g.arc(side * 6, 3, 2.4, 0, Math.PI * 2);
      g.fill();
      if (angry) {
        g.strokeStyle = COLORS.ink;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(side * 11, -6);
        g.lineTo(side * 2, -3);
        g.stroke();
      }
    }
    if (d.kind === "tough") {
      g.fillStyle = "#334155";
      for (let i = 0; i < d.hp; i += 1) g.fillRect(-7 + i * 9, -d.r - 2, 6, 4);
    }
    if (d.kind === "shooter") {
      g.fillStyle = "#334155";
      g.fillRect(-3, d.r - 3, 6, 8);
    }
    if (d.kind === "diver") {
      // a nose spike that points down
      g.fillStyle = "#334155";
      g.beginPath();
      g.moveTo(-6, d.r - 2);
      g.lineTo(6, d.r - 2);
      g.lineTo(0, d.r + 10);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  function draw(g) {
    g.save();
    if (state.shake > 0) g.translate(rand(-5, 5) * state.shake * 2, rand(-5, 5) * state.shake * 2);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, skyTop);
    sky.addColorStop(1, skyBottom);
    g.fillStyle = sky;
    g.fillRect(-10, -10, W + 20, H + 20);
    if (night) {
      for (const s of state.stars) {
        const y = (s.y + state.scroll * 20) % H;
        g.globalAlpha = 0.5 + Math.sin(state.time * 2 + s.t) * 0.4;
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(s.x, y, s.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    g.strokeStyle = "rgba(255,255,255,0.18)";
    g.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const x = (i * 61 + 20) % W;
      const y = ((state.scroll * 380 + i * 97) % (H + 80)) - 40;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 34);
      g.stroke();
    }
    for (const c of state.clouds) drawCloud(g, c.x, c.y, c.s, night ? 0.18 : 0.7);

    for (const s of state.powerups) {
      g.fillStyle = "rgba(251,191,36,0.3)";
      g.beginPath();
      g.arc(s.x, s.y, 20 + Math.sin(s.t * 6) * 3, 0, Math.PI * 2);
      g.fill();
      g.save();
      g.translate(s.x, s.y);
      g.rotate(s.t * 2);
      drawStar(g, 0, 0, 15, COLORS.sun);
      g.restore();
    }
    for (const d of state.drones) drawDrone(g, d);
    for (const p of state.pellets) {
      g.fillStyle = "#ef4444";
      g.beginPath();
      g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fecaca";
      g.beginPath();
      g.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2);
      g.fill();
    }
    for (const b of state.bullets) {
      roundRect(g, b.x - 3, b.y - 10, 6, 18, 3);
      g.fillStyle = state.double > 0 ? COLORS.sun : "#ffffff";
      g.fill();
    }
    drawJet(g);
    particles.draw(g);
    g.restore();
    if (!state.over) drawClock(g, state.timeLeft, level.time);
  }

  return {
    update,
    draw,
    level,
    /** Relative drag: a finger anywhere moves the jet the same way (the finger never covers it). */
    pointerDown(p) {
      if (!validPoint(p)) return;
      state.dragging = true;
      state.grab = { px: p.x, py: p.y, jx: state.jet.x, jy: state.jet.y };
      state.goal = { x: state.jet.x, y: state.jet.y };
    },
    pointerMove(p) {
      if (!validPoint(p)) return;
      if (!state.dragging || !state.grab) return;
      const grab = state.grab;
      state.goal = {
        x: clamp(grab.jx + (p.x - grab.px) * DRAG_GAIN, 28, W - 28),
        y: clamp(grab.jy + (p.y - grab.py) * DRAG_GAIN, 140, H - 40),
      };
    },
    pointerUp() {
      state.dragging = false;
      state.grab = null;
      state.goal = null;
    },
    /** name: "left" | "right" | "up" | "down" */
    key(name, down) {
      if (name in state.keys) state.keys[name] = down;
    },
    input: {
      setLeft: (value) => (state.keys.left = value),
      setRight: (value) => (state.keys.right = value),
    },
    release() {
      state.dragging = false;
      state.grab = null;
      state.goal = null;
      state.keys = { left: false, right: false, up: false, down: false };
    },
    peek: () => state,
  };
}
