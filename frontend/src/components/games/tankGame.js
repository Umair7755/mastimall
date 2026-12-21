import { sfx } from "@/components/games/sound";
import {
  COLORS,
  H,
  W,
  clamp,
  createParticles,
  createStage,
  drawCloud,
  drawStar,
  hit,
  pick,
  rand,
  roundRect,
  skyFor,
} from "@/components/games/engine";

const GROUND = 612;
const TANK_SPEED = 250;
const FIRE_EVERY = 0.26;
const SHELL_SPEED = 640;

/**
 * Tank Blast: hold or tap the sky to aim and fire; move with ← → (keys or on-screen buttons).
 * Pop balloons, paper planes and toy UFOs. UFOs (stage 2+) drop bombs, and from stage 3 bombs also fall
 * from the sky: a bomb on the tank costs a heart.
 */
export function createTankGame(canvas, { stage, target, onHits, onLives, onEnd }) {
  const speed = 1.1 + (stage - 1) * 0.18;
  const particles = createParticles();
  const [skyTop, skyBottom] = skyFor(stage);
  const night = stage >= 5;
  const state = {
    tank: { x: W / 2, inv: 0, wheel: 0, recoil: 0 },
    angle: -Math.PI / 2,
    aim: null,
    holding: false,
    cooldown: 0,
    shells: [],
    enemies: [],
    bombs: [],
    spawnIn: 0.6,
    skyBombIn: 3,
    hits: 0,
    lives: 3,
    over: false,
    endIn: 0,
    shake: 0,
    time: 0,
    keys: { left: false, right: false, fire: false },
    clouds: Array.from({ length: 5 }, (_, i) => ({ x: rand(0, W), y: 60 + i * 70, s: rand(0.7, 1.3), v: rand(8, 20) })),
    stars: Array.from({ length: 40 }, () => ({ x: rand(0, W), y: rand(0, 420), r: rand(0.6, 1.8), t: rand(0, 6) })),
  };

  function spawn() {
    const types = ["balloon", "balloon"];
    if (stage >= 2) types.push("plane", "ufo");
    if (stage >= 3) types.push("plane");
    if (stage >= 4) types.push("ufo", "plane");
    if (stage >= 5) types.push("ufo");
    const type = pick(types);
    const fromLeft = Math.random() < 0.5;
    const dir = fromLeft ? 1 : -1;
    const base = { x: fromLeft ? -40 : W + 40, t: rand(0, 6), hp: 1 };
    if (type === "balloon") {
      state.enemies.push({ ...base, type, y: rand(90, 430), vx: dir * rand(45, 85) * speed, r: 21, color: pick(COLORS.party) });
    } else if (type === "plane") {
      state.enemies.push({ ...base, type, y: rand(80, 320), vx: dir * rand(110, 150) * speed, r: 18 });
    } else {
      state.enemies.push({ ...base, type, y: rand(70, 210), vx: dir * rand(65, 95) * speed, r: 24, bombIn: rand(0.7, 1.5) / speed });
    }
  }

  function fire() {
    if (state.cooldown > 0 || state.over) return;
    state.cooldown = FIRE_EVERY;
    const tx = state.tank.x + Math.cos(state.angle) * 40;
    const ty = GROUND - 40 + Math.sin(state.angle) * 40;
    state.shells.push({ x: tx, y: ty, vx: Math.cos(state.angle) * SHELL_SPEED, vy: Math.sin(state.angle) * SHELL_SPEED, r: 6, trail: [] });
    state.tank.recoil = 1;
    particles.burst(tx, ty, { count: 5, colors: ["#e2e8f0", "#cbd5e1"], speed: 60, size: 6, life: 0.35, gravity: -40 });
    sfx.cannon();
  }

  function loseLife() {
    state.lives -= 1;
    state.tank.inv = 1.6;
    state.shake = 0.4;
    sfx.hurt();
    onLives?.(state.lives);
    particles.burst(state.tank.x, GROUND - 30, { count: 22, colors: ["#f97316", "#fbbf24", "#ef4444", "#64748b"], speed: 220, size: 6 });
    if (state.lives <= 0) {
      state.over = "lose";
      state.endIn = 1.1;
      sfx.lose();
    }
  }

  function update(dt) {
    state.time += dt;
    if (state.endIn > 0) {
      state.endIn -= dt;
      if (state.endIn <= 0) {
        onEnd?.(state.over);
        state.endIn = -1;
      }
    }
    for (const c of state.clouds) {
      c.x += c.v * dt;
      if (c.x > W + 60) c.x = -100;
    }

    // tank
    const tank = state.tank;
    const move = (state.keys.right ? 1 : 0) - (state.keys.left ? 1 : 0);
    if (!state.over || state.over === "win") {
      tank.x = clamp(tank.x + move * TANK_SPEED * dt, 44, W - 44);
      tank.wheel += move * dt * 8;
    }
    tank.inv = Math.max(0, tank.inv - dt);
    tank.recoil = Math.max(0, tank.recoil - dt * 6);
    if (state.keys.fire && !state.holding && state.aim) {
      // keyboard play: the aim point rides along with the tank
      state.aim.x = clamp(state.aim.x + move * TANK_SPEED * dt, 10, W - 10);
    }
    if (state.aim) {
      const a = Math.atan2(state.aim.y - (GROUND - 40), state.aim.x - tank.x);
      state.angle = clamp(a, -Math.PI + 0.12, -0.12);
    }
    state.cooldown -= dt;
    if (state.holding && state.aim) fire();
    if (state.keys.fire) {
      if (!state.aim) state.aim = { x: tank.x, y: 200 };
      fire();
    }

    // spawning
    if (!state.over) {
      state.spawnIn -= dt;
      const most = 4 + stage;
      if (state.spawnIn <= 0 && state.enemies.length < most) {
        spawn();
        state.spawnIn = Math.max(0.38, 1.25 - stage * 0.17) * rand(0.7, 1.2);
      }
      if (stage >= 3) {
        state.skyBombIn -= dt;
        if (state.skyBombIn <= 0) {
          state.bombs.push({ x: rand(30, W - 30), y: -20, vy: 60, r: 10 });
          state.skyBombIn = rand(1.6, 2.8) / speed;
        }
      }
    }

    // enemies
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      e.t += dt;
      const flee = state.over === "win" ? 3 : 1;
      e.x += e.vx * dt * flee;
      if (e.type === "balloon") e.y += Math.sin(e.t * 2) * 18 * dt;
      if (e.type === "plane") e.y += Math.sin(e.t * 3) * 40 * dt;
      if (e.type === "ufo" && !state.over) {
        e.bombIn -= dt;
        if (e.bombIn <= 0 && e.x > 20 && e.x < W - 20) {
          state.bombs.push({ x: e.x, y: e.y + 18, vy: 40, r: 10 });
          e.bombIn = rand(1.1, 2.1) / speed;
        }
      }
      if (e.x < -70 || e.x > W + 70) state.enemies.splice(i, 1);
    }

    // shells
    for (let i = state.shells.length - 1; i >= 0; i -= 1) {
      const s = state.shells[i];
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 6) s.trail.shift();
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      let gone = s.x < -20 || s.x > W + 20 || s.y < -20;
      for (let j = state.enemies.length - 1; j >= 0 && !gone; j -= 1) {
        const e = state.enemies[j];
        if (!hit(s, e)) continue;
        gone = true;
        e.hp -= 1;
        if (e.hp <= 0) {
          state.enemies.splice(j, 1);
          particles.burst(e.x, e.y, { count: 18, colors: e.type === "balloon" ? [e.color, "#ffffff", COLORS.sun] : COLORS.party });
          particles.text(e.x, e.y - 10, "+1");
          sfx.pop();
          if (!state.over) {
            state.hits += 1;
            onHits?.(state.hits);
            if (state.hits >= target) {
              state.over = "win";
              state.endIn = 1.3;
              sfx.win();
              for (let k = 0; k < 6; k += 1) particles.burst(rand(60, W - 60), rand(120, 380), { count: 24, speed: 260 });
            }
          }
        }
      }
      for (let j = state.bombs.length - 1; j >= 0 && !gone; j -= 1) {
        if (!hit(s, state.bombs[j])) continue;
        gone = true;
        particles.burst(state.bombs[j].x, state.bombs[j].y, { count: 12, colors: ["#fbbf24", "#f97316", "#94a3b8"], speed: 150 });
        state.bombs.splice(j, 1);
        sfx.pop();
      }
      if (gone) state.shells.splice(i, 1);
    }

    // bombs
    for (let i = state.bombs.length - 1; i >= 0; i -= 1) {
      const b = state.bombs[i];
      b.vy += 230 * dt;
      b.y += b.vy * dt;
      const tankBox = { x: tank.x, y: GROUND - 24, r: 30 };
      if (!state.over && tank.inv <= 0 && hit(b, tankBox)) {
        state.bombs.splice(i, 1);
        loseLife();
        continue;
      }
      if (b.y > GROUND - 4) {
        particles.burst(b.x, GROUND - 4, { count: 12, colors: ["#a16207", "#78350f", "#fbbf24"], speed: 140, size: 5 });
        sfx.boom();
        state.bombs.splice(i, 1);
      }
    }

    state.shake = Math.max(0, state.shake - dt);
    particles.update(dt);
  }

  function drawTank(g) {
    const { x, inv, wheel, recoil } = state.tank;
    if (inv > 0 && Math.floor(inv * 10) % 2 === 0) return;
    const y = GROUND;
    // shadow
    g.fillStyle = "rgba(15,23,42,0.18)";
    g.beginPath();
    g.ellipse(x, y + 2, 44, 6, 0, 0, Math.PI * 2);
    g.fill();
    // barrel
    g.save();
    g.translate(x, y - 40);
    g.rotate(state.angle);
    roundRect(g, 4 - recoil * 6, -5, 38, 10, 4);
    g.fillStyle = COLORS.brandDark;
    g.fill();
    roundRect(g, 34 - recoil * 6, -6.5, 10, 13, 3);
    g.fillStyle = COLORS.sun;
    g.fill();
    g.restore();
    // turret
    g.fillStyle = COLORS.brandDark;
    g.beginPath();
    g.arc(x, y - 36, 16, Math.PI, 0);
    g.fill();
    // body
    roundRect(g, x - 34, y - 38, 68, 22, 9);
    g.fillStyle = COLORS.brand;
    g.fill();
    g.fillStyle = COLORS.sun;
    g.fillRect(x - 30, y - 27, 60, 4);
    drawStar(g, x, y - 32, 6, "#ffffff");
    // treads
    roundRect(g, x - 40, y - 20, 80, 20, 10);
    g.fillStyle = "#1e293b";
    g.fill();
    for (let i = 0; i < 5; i += 1) {
      const wx = x - 30 + i * 15;
      g.fillStyle = "#94a3b8";
      g.beginPath();
      g.arc(wx, y - 10, 6, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#334155";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(wx + Math.cos(wheel) * 5, y - 10 + Math.sin(wheel) * 5);
      g.lineTo(wx - Math.cos(wheel) * 5, y - 10 - Math.sin(wheel) * 5);
      g.stroke();
    }
  }

  function drawEnemy(g, e) {
    if (e.type === "balloon") {
      g.strokeStyle = "rgba(15,23,42,0.4)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(e.x, e.y + 22);
      g.quadraticCurveTo(e.x + Math.sin(e.t * 3) * 6, e.y + 34, e.x, e.y + 46);
      g.stroke();
      g.fillStyle = e.color;
      g.beginPath();
      g.ellipse(e.x, e.y, 19, 23, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(e.x - 4, e.y + 22);
      g.lineTo(e.x + 4, e.y + 22);
      g.lineTo(e.x, e.y + 27);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.55)";
      g.beginPath();
      g.ellipse(e.x - 7, e.y - 8, 5, 8, -0.4, 0, Math.PI * 2);
      g.fill();
    } else if (e.type === "plane") {
      const dir = Math.sign(e.vx) || 1;
      g.save();
      g.translate(e.x, e.y);
      g.scale(dir, 1);
      g.fillStyle = "#ffffff";
      g.strokeStyle = "#94a3b8";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(22, 0);
      g.lineTo(-18, -12);
      g.lineTo(-10, 0);
      g.lineTo(-18, 12);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = "#e2e8f0";
      g.beginPath();
      g.moveTo(22, 0);
      g.lineTo(-10, 0);
      g.lineTo(-14, 6);
      g.closePath();
      g.fill();
      g.restore();
    } else {
      g.fillStyle = "rgba(125,211,252,0.85)";
      g.beginPath();
      g.arc(e.x, e.y - 6, 12, Math.PI, 0);
      g.fill();
      g.fillStyle = "#a855f7";
      g.beginPath();
      g.ellipse(e.x, e.y + 2, 26, 9, 0, 0, Math.PI * 2);
      g.fill();
      for (let i = -2; i <= 2; i += 1) {
        g.fillStyle = Math.floor(e.t * 6 + i) % 2 ? COLORS.sun : "#f0abfc";
        g.beginPath();
        g.arc(e.x + i * 9, e.y + 3, 2.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function draw(g) {
    g.save();
    if (state.shake > 0) g.translate(rand(-5, 5) * state.shake * 2, rand(-5, 5) * state.shake * 2);
    const sky = g.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, skyTop);
    sky.addColorStop(1, skyBottom);
    g.fillStyle = sky;
    g.fillRect(-10, -10, W + 20, H + 20);
    if (night) {
      for (const s of state.stars) {
        g.globalAlpha = 0.5 + Math.sin(state.time * 2 + s.t) * 0.4;
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      g.fillStyle = "#fef3c7";
      g.beginPath();
      g.arc(360, 90, 26, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = "rgba(253,224,71,0.9)";
      g.beginPath();
      g.arc(360, 96, 30, 0, Math.PI * 2);
      g.fill();
    }
    for (const c of state.clouds) drawCloud(g, c.x, c.y, c.s, night ? 0.25 : 0.85);
    // hills
    g.fillStyle = night ? "#312e81" : "#86efac";
    g.beginPath();
    g.moveTo(0, GROUND);
    for (let x = 0; x <= W; x += 30) g.lineTo(x, GROUND - 70 - Math.sin(x / 60) * 26);
    g.lineTo(W, GROUND);
    g.fill();
    g.fillStyle = night ? "#3730a3" : "#4ade80";
    g.beginPath();
    g.moveTo(0, GROUND);
    for (let x = 0; x <= W; x += 30) g.lineTo(x, GROUND - 34 - Math.cos(x / 45) * 14);
    g.lineTo(W, GROUND);
    g.fill();
    // ground
    g.fillStyle = night ? "#1e1b4b" : "#16a34a";
    g.fillRect(0, GROUND, W, 14);
    g.fillStyle = night ? "#0f172a" : "#a16207";
    g.fillRect(0, GROUND + 14, W, H - GROUND);
    g.fillStyle = "rgba(255,255,255,0.35)";
    for (let x = 10; x < W; x += 40) g.fillRect(x, GROUND + 44, 22, 4);

    for (const e of state.enemies) drawEnemy(g, e);
    for (const b of state.bombs) {
      g.fillStyle = "#0f172a";
      g.beginPath();
      g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ef4444";
      g.fillRect(b.x - 3, b.y - b.r - 5, 6, 6);
      g.fillStyle = Math.floor(state.time * 12) % 2 ? COLORS.sun : "#f97316";
      g.beginPath();
      g.arc(b.x, b.y - b.r - 7, 3, 0, Math.PI * 2);
      g.fill();
    }
    for (const s of state.shells) {
      s.trail.forEach((t, i) => {
        g.globalAlpha = (i + 1) / 10;
        g.fillStyle = "#fde68a";
        g.beginPath();
        g.arc(t.x, t.y, 4, 0, Math.PI * 2);
        g.fill();
      });
      g.globalAlpha = 1;
      g.fillStyle = COLORS.sun;
      g.strokeStyle = "#b45309";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    drawTank(g);
    if (state.aim && state.holding && !state.over) {
      g.strokeStyle = "rgba(255,255,255,0.9)";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(state.aim.x, state.aim.y, 14, 0, Math.PI * 2);
      g.moveTo(state.aim.x - 20, state.aim.y);
      g.lineTo(state.aim.x + 20, state.aim.y);
      g.moveTo(state.aim.x, state.aim.y - 20);
      g.lineTo(state.aim.x, state.aim.y + 20);
      g.stroke();
    }
    particles.draw(g);
    g.restore();
  }

  const stageApi = createStage(canvas, { update, draw });

  function aimAt(event) {
    const p = stageApi.toWorld(event);
    state.aim = { x: p.x, y: Math.min(p.y, GROUND - 60) };
  }
  function onDown(event) {
    event.preventDefault();
    canvas.setPointerCapture?.(event.pointerId);
    state.holding = true;
    aimAt(event);
    fire();
  }
  function onMove(event) {
    if (state.holding) aimAt(event);
  }
  function onUp() {
    state.holding = false;
  }
  function onKey(event, down) {
    const key = event.key;
    if (key === "ArrowLeft" || key === "a" || key === "A") state.keys.left = down;
    else if (key === "ArrowRight" || key === "d" || key === "D") state.keys.right = down;
    else if (key === " " || key === "ArrowUp" || key === "w" || key === "W") state.keys.fire = down;
    else if (key === "ArrowDown" || key === "s" || key === "S") {
      // ↓ tilts the turret back to straight up
      if (down) state.aim = { x: state.tank.x, y: 200 };
    } else return;
    event.preventDefault();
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
    input: {
      setLeft: (value) => (state.keys.left = value),
      setRight: (value) => (state.keys.right = value),
    },
    setPaused: (value) => {
      stageApi.setPaused(value);
      state.holding = false;
      state.keys.left = state.keys.right = state.keys.fire = false;
    },
    destroy() {
      stageApi.destroy();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
    },
  };
}
