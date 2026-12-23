/**
 * Masti Run game logic + drawing, with no browser or app code.
 * SHARED CORE: the same file is in frontend/src/components/games/core and mobile/src/components/games/core.
 *
 * Run right through a toy-shop world, jump gaps, stomp wind-up toys and grab coins. Reach the flag with
 * enough coins before the clock runs out. Every stage is built from its own fixed seed, so a stage is the
 * same on the website and in the app, every time.
 */
import { COLORS, H, SILENT, W, clamp, createParticles, drawClock, drawCloud, drawStar, rand, roundRect, skyFor } from "./engine";
import { levelFor } from "./levels";

export const T = 45; // tile size
const ROWS = 14;
const TOP = 100; // y of row 0 (under the HUD)
const GROUND = 11; // usual ground row: its top is y = 595
const HIGHEST = 8; // hills go up to this row

const GRAVITY = 2100;
const JUMP_V = 800; // ≈ 152 px high (3.4 tiles), ≈ 4 tiles long at full speed
const CUT_V = 330; // let go of jump early: short hop
const RUN = 250;
const ACCEL = 1900;
const AIR_ACCEL = 1300;
const FRICTION = 2300;
const MAX_FALL = 900;
const STOMP_V = 560;
const SPRING_V = 1180;
const COYOTE = 0.1;
const BUFFER = 0.14;
const PW = 26;
const PH = 44;
const STEP = 1 / 120;

const EMPTY = 0;
const DIRT = 1;
const BLOCK = 2;
const GIFT = 3;
const OPENED = 4;

const BLOCK_COLORS = ["#f472b6", "#60a5fa", "#fbbf24", "#34d399", "#a78bfa"];
const LETTERS = "MASTI";

const rowTop = (row) => TOP + row * T;
const rowOf = (y) => Math.floor((y - TOP) / T);
const colOf = (x) => Math.floor(x / T);

/** Small, fast seeded random numbers (mulberry32): the same stage is the same level everywhere. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build a stage from chunks. Every chunk is made so it can be crossed with one normal jump at most,
 * and every coin is reachable (some only with a spring).
 */
export function buildLevel(stage, L) {
  const r = seeded(L.seed ?? 7919 + stage * 4243);
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const chance = (p) => r() < p;
  const choose = (list) => list[Math.floor(r() * list.length)];
  const grid = [];
  const coins = [];
  const enemies = [];
  const springs = [];
  const movers = [];
  const spikes = [];
  let g = GROUND;

  const column = (top) => {
    const c = new Array(ROWS).fill(EMPTY);
    if (top != null) for (let k = top; k < ROWS; k += 1) c[k] = DIRT;
    grid.push(c);
    return grid.length - 1;
  };
  const flat = (n) => {
    const from = grid.length;
    for (let i = 0; i < n; i += 1) column(g);
    return from;
  };
  const coin = (col, row, dx = 0) => coins.push({ x: col * T + T / 2 + dx, y: rowTop(row) + T / 2, t: rand(0, 6), taken: false });
  const coinRow = (from, n, row) => {
    for (let i = 0; i < n; i += 1) coin(from + i, row);
  };
  const coinArc = (from, n, row, lift = 2) => {
    for (let i = 0; i < n; i += 1) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      coins.push({ x: from * T + T / 2 + i * T, y: rowTop(row) + T / 2 - Math.sin(k * Math.PI) * lift * T * 0.5, t: rand(0, 6), taken: false });
    }
  };
  const enemy = (from, n, rowGround) => {
    if (n < 3 || !chance(L.enemy)) return;
    const kind = choose(L.enemies);
    const minX = from * T + 18;
    const maxX = (from + n) * T - 18;
    const x = rand(minX + 20, maxX - 20);
    const floor = rowTop(rowGround);
    const speed = L.enemySpeed * rand(0.85, 1.15);
    if (kind === "bird") {
      enemies.push({ kind, x, y: floor - T * 2.2, baseY: floor - T * 2.2, minX: minX - T * 2, maxX: maxX + T * 2, vx: -speed * 1.2, t: rand(0, 6), dead: 0 });
    } else {
      enemies.push({ kind, x, y: floor, floor, minX, maxX, vx: -speed, t: rand(0, 6), dead: 0 });
    }
  };

  const chunks = {
    run() {
      const n = ri(5, 8);
      const from = flat(n);
      if (chance(0.7)) coinRow(from + 1, n - 2, g - 1);
      enemy(from, n, g);
      if (L.pairs && n >= 7) enemy(from, n, g);
    },
    gap() {
      flat(2);
      const w = ri(L.gap[0], L.gap[1]);
      const from = grid.length;
      for (let i = 0; i < w; i += 1) column(null);
      coinArc(from - 1, w + 2, g - 2, 1.4);
      flat(2);
    },
    step() {
      const options = [-2, -1, 1, 2].filter((d) => g - d >= HIGHEST && g - d <= GROUND);
      const d = choose(options);
      flat(1);
      g -= d;
      const n = ri(3, 5);
      const from = flat(n);
      coinRow(from, Math.min(3, n), g - 1);
      enemy(from, n, g);
    },
    blocks() {
      const n = ri(7, 9);
      const from = flat(n);
      const row = g - 3;
      const len = ri(3, 4);
      const at = from + 2;
      const giftAt = at + ri(0, len - 1);
      for (let i = 0; i < len; i += 1) grid[at + i][row] = at + i === giftAt ? GIFT : BLOCK;
      coinRow(at, len, row - 1);
      enemy(from, n, g);
    },
    stairs() {
      flat(1);
      const tall = ri(2, 3);
      for (let k = 1; k <= tall; k += 1) {
        const c = column(g);
        for (let j = 1; j <= k; j += 1) grid[c][g - j] = BLOCK;
      }
      // a two-block top, so a running jump can land on it
      const peak = column(g);
      for (let j = 1; j <= tall; j += 1) grid[peak][g - j] = BLOCK;
      coin(peak - 1, g - tall - 1);
      coin(peak, g - tall - 1);
      if (L.gap[1] >= 2 && chance(0.6)) {
        const w = ri(1, 2);
        const from = grid.length;
        for (let i = 0; i < w; i += 1) column(null);
        coinRow(from, w, g - tall - 1);
      }
      for (let k = tall; k >= 1; k -= 1) {
        const c = column(g);
        for (let j = 1; j <= k; j += 1) grid[c][g - j] = BLOCK;
      }
      flat(2);
    },
    spring() {
      // a spring throws you ~6 tiles: leave safe ground after it
      const from = flat(10);
      const at = from + 2;
      springs.push({ x: at * T + T / 2, y: rowTop(g), squash: 0 });
      coinRow(at, 3, g - 6);
      coin(at + 1, g - 5);
      enemy(from + 3, 3, g);
    },
    spikes() {
      const n = 6;
      const from = flat(n);
      const w = ri(1, 2);
      spikes.push({ x: (from + 2) * T + 4, y: rowTop(g), w: w * T - 8 });
      coinArc(from + 1, w + 2, g - 2, 1.6);
    },
    mover() {
      flat(2);
      const w = 5;
      const from = grid.length;
      for (let i = 0; i < w; i += 1) column(null);
      const mw = T * 2;
      movers.push({ x: from * T + 4, y: rowTop(g), w: mw, minX: from * T + 4, maxX: (from + w) * T - mw - 4, vx: L.moverSpeed });
      coinRow(from + 1, 3, g - 2);
      flat(2);
    },
  };

  flat(7);
  coinRow(3, 3, g - 1);
  const end = L.length - 14;
  let last = "";
  while (grid.length < end) {
    let kind = choose(L.chunks);
    if (kind === last && (kind === "gap" || kind === "mover" || kind === "spikes")) kind = "run";
    last = kind;
    chunks[kind]();
  }
  // home stretch: back to normal ground, then the flag and the toy shop
  if (g !== GROUND) {
    flat(1);
    g = GROUND;
  }
  const finish = flat(14);
  const flagCol = finish + 6;
  for (let r2 = 0; r2 < ROWS; r2 += 1) grid[grid.length - 1][r2] = BLOCK; // wall at the very end
  const boxes = grid.reduce((sum, c) => sum + c.filter((v) => v === GIFT).length, 0);
  return {
    grid,
    coins,
    enemies,
    springs,
    movers,
    spikes,
    flag: { x: flagCol * T + T / 2, y: rowTop(g) },
    shop: { x: (flagCol + 2) * T, y: rowTop(g) },
    width: grid.length * T,
    available: coins.length + boxes,
  };
}

export function createRunCore({ stage, target, sfx = SILENT, onHits, onLives, onTime, onEnd }) {
  const level = levelFor("run", stage);
  const goal = target || level.target;
  const world = buildLevel(stage, level);
  const { grid } = world;
  const particles = createParticles();
  const [skyTop, skyBottom] = skyFor(stage);
  const night = stage >= 4;
  const state = {
    p: { x: T * 2, y: rowTop(GROUND), vx: 0, vy: 0, face: 1, ground: false, coyote: 0, buffer: 0, inv: 0, run: 0, on: null, squash: 0, jumping: false },
    keys: { left: false, right: false, jump: false },
    check: { x: T * 2, y: rowTop(GROUND) },
    cam: 0,
    hits: 0,
    lives: 3,
    timeLeft: level.time,
    shownSecond: level.time,
    over: false,
    reason: "",
    endIn: 0,
    shake: 0,
    time: 0,
    bumps: [],
    nagIn: 0,
    clouds: Array.from({ length: 7 }, (_, i) => ({ x: i * 150 + rand(0, 80), y: rand(150, 330), s: rand(0.7, 1.3) })),
    stars: Array.from({ length: 45 }, () => ({ x: rand(0, W), y: rand(0, 420), r: rand(0.6, 1.8), t: rand(0, 6) })),
  };

  const solid = (col, row) => {
    if (col < 0 || col >= grid.length) return true;
    if (row < 0 || row >= ROWS) return false;
    return grid[col][row] !== EMPTY;
  };

  function end(outcome, reason, delay) {
    state.over = outcome;
    state.reason = reason;
    state.endIn = delay;
  }

  function addCoins(n, x, y) {
    if (state.over) return;
    state.hits += n;
    onHits?.(state.hits);
    particles.text(x, y, `+${n}`);
  }

  function hurt(fromX) {
    const p = state.p;
    if (state.over || p.inv > 0) return;
    state.lives -= 1;
    p.inv = 1.4;
    state.shake = 0.35;
    p.vx = (p.x < fromX ? -1 : 1) * 260;
    p.vy = -420;
    p.jumping = false;
    p.ground = false;
    p.on = null;
    sfx.hurt();
    onLives?.(state.lives);
    particles.burst(p.x, p.y - PH / 2, { count: 18, colors: ["#f97316", "#fbbf24", "#ef4444", "#94a3b8"], speed: 200, size: 5 });
    if (state.lives <= 0) {
      end("lose", "hearts", 1.2);
      sfx.lose();
    }
  }

  function fell() {
    const p = state.p;
    state.lives -= 1;
    sfx.hurt();
    onLives?.(state.lives);
    if (state.lives <= 0) {
      end("lose", "hearts", 0.9);
      sfx.lose();
      p.y = H + 200;
      p.vy = 0;
      return;
    }
    p.x = state.check.x;
    p.y = state.check.y;
    p.vx = 0;
    p.vy = 0;
    p.inv = 1.6;
    p.on = null;
    state.shake = 0.3;
  }

  function bump(col, row) {
    state.bumps.push({ col, row, t: 0 });
    if (grid[col][row] === GIFT) {
      grid[col][row] = OPENED;
      const x = col * T + T / 2;
      const y = rowTop(row);
      particles.burst(x, y, { count: 14, colors: [COLORS.sun, "#ffffff", "#f472b6"], speed: 160, gravity: 200 });
      addCoins(1, x, y - 18);
      sfx.star();
    } else {
      sfx.cannon();
    }
  }

  function moveX(p, dt) {
    p.x += p.vx * dt;
    const top = p.y - PH + 1;
    const bottom = p.y - 1;
    const r0 = rowOf(top);
    const r1 = rowOf(bottom);
    if (p.vx > 0) {
      const c = colOf(p.x + PW / 2);
      for (let row = r0; row <= r1; row += 1) {
        if (solid(c, row)) {
          p.x = c * T - PW / 2 - 0.01;
          p.vx = 0;
          break;
        }
      }
    } else if (p.vx < 0) {
      const c = colOf(p.x - PW / 2);
      for (let row = r0; row <= r1; row += 1) {
        if (solid(c, row)) {
          p.x = (c + 1) * T + PW / 2 + 0.01;
          p.vx = 0;
          break;
        }
      }
    }
  }

  function moveY(p, dt) {
    const before = p.y;
    p.y += p.vy * dt;
    const c0 = colOf(p.x - PW / 2 + 1);
    const c1 = colOf(p.x + PW / 2 - 1);
    p.ground = false;
    p.on = null;
    if (p.vy >= 0) {
      const row = rowOf(p.y);
      for (let c = c0; c <= c1; c += 1) {
        if (row >= 0 && row < ROWS && solid(c, row) && before <= rowTop(row) + 0.5) {
          p.y = rowTop(row);
          p.vy = 0;
          p.ground = true;
          p.on = null;
          break;
        }
      }
      if (!p.ground) {
        for (const m of world.movers) {
          if (before <= m.y + 0.5 && p.y >= m.y && p.x + PW / 2 > m.x && p.x - PW / 2 < m.x + m.w) {
            p.y = m.y;
            p.vy = 0;
            p.ground = true;
            p.on = m;
            break;
          }
        }
      }
    } else {
      const row = rowOf(p.y - PH);
      let hitCol = null;
      for (let c = c0; c <= c1; c += 1) {
        if (row >= 0 && solid(c, row)) {
          if (hitCol === null || Math.abs(c * T + T / 2 - p.x) < Math.abs(hitCol * T + T / 2 - p.x)) hitCol = c;
        }
      }
      if (hitCol !== null) {
        p.y = rowTop(row + 1) + PH;
        p.vy = 0;
        bump(hitCol, row);
      }
    }
  }

  function physics(dt) {
    const p = state.p;
    const keys = state.over ? { left: false, right: state.over === "win", jump: false } : state.keys;
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const accel = p.ground ? ACCEL : AIR_ACCEL;
    const top = state.over === "win" ? RUN * 0.45 : RUN;
    if (dir !== 0) {
      p.vx = clamp(p.vx + dir * accel * dt, -top, top);
      p.face = dir;
    } else if (p.ground) {
      const slow = FRICTION * dt;
      p.vx = Math.abs(p.vx) <= slow ? 0 : p.vx - Math.sign(p.vx) * slow;
    }
    // jump: coyote time + a short buffer so taps feel fair
    p.coyote = p.ground ? COYOTE : Math.max(0, p.coyote - dt);
    p.buffer = Math.max(0, p.buffer - dt);
    if (p.buffer > 0 && p.coyote > 0 && !state.over) {
      p.vy = -JUMP_V;
      p.ground = false;
      p.coyote = 0;
      p.buffer = 0;
      p.on = null;
      p.squash = 0.12;
      p.jumping = true;
      sfx.jump?.();
    }
    // let go early for a short hop (only for your own jump, not springs or stomps)
    if (p.jumping && !keys.jump && p.vy < -CUT_V) p.vy = -CUT_V;
    if (p.vy >= 0) p.jumping = false;
    p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);
    if (p.on) p.x += p.on.vx * dt; // ride the plank
    moveX(p, dt);
    moveY(p, dt);
    if (p.ground && !p.on) {
      // checkpoint: last safe ground, at least 2 tiles from any pit, so a fall never respawns you at an edge
      const c = colOf(p.x);
      const row = rowOf(p.y);
      let safe = row >= 0 && row < ROWS;
      for (let k = -2; k <= 2 && safe; k += 1) safe = grid[c + k]?.[row] === DIRT && grid[c + k]?.[row - 1] === EMPTY;
      if (safe) state.check = { x: c * T + T / 2, y: p.y };
    }
  }

  function updateEnemies(dt) {
    const p = state.p;
    for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
      const e = world.enemies[i];
      e.t += dt;
      if (e.dead > 0) {
        e.dead += dt;
        if (e.dead > 0.45) world.enemies.splice(i, 1);
        continue;
      }
      if (Math.abs(e.x - p.x) > W * 1.6) continue; // far away: sleep
      e.x += e.vx * dt;
      if (e.x < e.minX) {
        e.x = e.minX;
        e.vx = Math.abs(e.vx);
      } else if (e.x > e.maxX) {
        e.x = e.maxX;
        e.vx = -Math.abs(e.vx);
      }
      if (e.kind === "ball") e.y = e.floor - Math.abs(Math.sin(e.t * 3.6)) * 58;
      if (e.kind === "bird") e.y = e.baseY + Math.sin(e.t * 2.6) * 30;
      if (state.over) continue;
      // hit box per toy
      const half = e.kind === "car" ? 17 : e.kind === "ball" ? 15 : 18;
      const tall = e.kind === "car" ? 30 : e.kind === "ball" ? 30 : 18;
      const eTop = e.kind === "bird" ? e.y - tall / 2 : e.y - tall;
      const eBottom = e.kind === "bird" ? e.y + tall / 2 : e.y;
      const overlap = p.x + PW / 2 > e.x - half && p.x - PW / 2 < e.x + half && p.y > eTop && p.y - PH < eBottom;
      if (!overlap) continue;
      if (p.vy > 60 && p.y - p.vy * STEP * 2 <= eTop + 12) {
        e.dead = 0.001;
        p.vy = state.keys.jump ? -JUMP_V * 0.95 : -STOMP_V;
        p.jumping = false;
        p.ground = false;
        particles.burst(e.x, eTop, { count: 16, colors: [COLORS.sun, "#ffffff", e.kind === "car" ? "#ef4444" : "#38bdf8"], speed: 170 });
        addCoins(1, e.x, eTop - 14);
        sfx.pop();
      } else {
        hurt(e.x);
      }
    }
  }

  function update(dt) {
    state.time += dt;
    if (state.endIn > 0) {
      state.endIn -= dt;
      if (state.endIn <= 0) {
        onEnd?.(state.over, state.reason);
        state.endIn = -1;
      }
    }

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

    // moving planks
    for (const m of world.movers) {
      m.x += m.vx * dt;
      if (m.x < m.minX) {
        m.x = m.minX;
        m.vx = Math.abs(m.vx);
      } else if (m.x > m.maxX) {
        m.x = m.maxX;
        m.vx = -Math.abs(m.vx);
      }
    }

    const p = state.p;
    const lost = state.over === "lose" && state.reason === "hearts";
    if (!lost) {
      let left = dt;
      while (left > 0) {
        const step = Math.min(STEP, left);
        physics(step);
        left -= step;
      }
    }
    p.inv = Math.max(0, p.inv - dt);
    p.squash = Math.max(0, p.squash - dt);
    if (p.ground && Math.abs(p.vx) > 10) p.run += dt * Math.abs(p.vx) / 18;
    if (!lost && p.y > H + 80) fell();

    // springs
    for (const s of world.springs) {
      s.squash = Math.max(0, s.squash - dt);
      if (!state.over && p.vy >= 0 && Math.abs(p.x - s.x) < 22 && p.y >= s.y - 22 && p.y <= s.y + 4) {
        p.vy = -SPRING_V;
        p.jumping = false;
        p.ground = false;
        p.on = null;
        s.squash = 0.25;
        sfx.boom();
        particles.burst(s.x, s.y - 18, { count: 10, colors: ["#ffffff", "#fda4af"], speed: 120, gravity: 120 });
      }
    }

    // spikes
    for (const k of world.spikes) {
      if (!state.over && p.x + PW / 2 - 4 > k.x && p.x - PW / 2 + 4 < k.x + k.w && p.y > k.y - 20) hurt(k.x + k.w / 2);
    }

    updateEnemies(dt);

    // coins
    for (const c of world.coins) {
      if (c.taken) continue;
      c.t += dt;
      if (Math.abs(c.x - p.x) < PW / 2 + 12 && c.y > p.y - PH - 12 && c.y < p.y + 12) {
        c.taken = true;
        sfx.coin();
        particles.burst(c.x, c.y, { count: 8, colors: [COLORS.sun, "#fff7ed"], speed: 110, gravity: 0, life: 0.4 });
        addCoins(1, c.x, c.y - 14);
      }
    }

    // flag: only with enough coins
    state.nagIn = Math.max(0, state.nagIn - dt);
    if (!state.over && p.x >= world.flag.x - 8) {
      if (state.hits >= goal) {
        end("win", "target", 1.8);
        sfx.win();
        for (let k = 0; k < 6; k += 1) particles.burst(world.flag.x + rand(-160, 160), rand(220, 420), { count: 22, speed: 260 });
      } else if (state.nagIn <= 0) {
        state.nagIn = 1.6;
        particles.text(world.flag.x, world.flag.y - 230, `Need ${goal - state.hits} more coins!`, "#ffffff");
        sfx.hurt();
      }
    }

    for (const b of state.bumps) b.t += dt;
    state.bumps = state.bumps.filter((b) => b.t < 0.2);

    // camera: the runner sits a bit left of centre
    const want = clamp(p.x - W * 0.4, 0, world.width - W);
    state.cam += (want - state.cam) * Math.min(1, dt * 9);
    state.shake = Math.max(0, state.shake - dt);
    particles.update(dt);
  }

  // ---------- drawing ----------

  function drawBackdrop(g) {
    const sky = g.createLinearGradient(0, 0, 0, H);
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
      g.fillStyle = "#fef9c3";
      g.beginPath();
      g.arc(355, 190, 26, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = "rgba(251,191,36,0.3)";
      g.beginPath();
      g.arc(360, 200, 46, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = COLORS.sun;
      g.beginPath();
      g.arc(360, 200, 32, 0, Math.PI * 2);
      g.fill();
    }
    const cam = state.cam;
    for (const c of state.clouds) {
      const x = ((((c.x - cam * 0.15) % 1050) + 1050) % 1050) - 120;
      drawCloud(g, x, c.y, c.s, night ? 0.16 : 0.75);
    }
    // far toy-block towers
    g.fillStyle = night ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.35)";
    for (let i = 0; i < 9; i += 1) {
      const span = 110;
      const x = ((((i * span - cam * 0.3) % (span * 9)) + span * 9) % (span * 9)) - 60;
      const tall = 70 + ((i * 53) % 4) * 38;
      roundRect(g, x, 560 - tall, 52, tall + 40, 8);
      g.fill();
      roundRect(g, x + 6, 552 - tall, 16, 10, 4);
      g.fill();
      roundRect(g, x + 30, 552 - tall, 16, 10, 4);
      g.fill();
    }
    // hills
    g.fillStyle = night ? "#3730a3" : "#86efac";
    g.beginPath();
    g.moveTo(-10, 600);
    for (let x = -10; x <= W + 10; x += 15) g.lineTo(x, 520 + Math.sin((x + cam * 0.5) / 70) * 22);
    g.lineTo(W + 10, 640);
    g.lineTo(-10, 640);
    g.closePath();
    g.fill();
  }

  function drawTile(g, c, row, kind) {
    const x = c * T;
    let y = rowTop(row);
    const b = state.bumps.find((item) => item.col === c && item.row === row);
    if (b) y -= Math.sin((b.t / 0.2) * Math.PI) * 9;
    if (kind === BLOCK) {
      const color = BLOCK_COLORS[(c + row) % BLOCK_COLORS.length];
      roundRect(g, x + 1, y + 1, T - 2, T - 2, 8);
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.55)";
      g.lineWidth = 3;
      roundRect(g, x + 6, y + 6, T - 12, T - 12, 5);
      g.stroke();
      g.fillStyle = "rgba(15,23,42,0.18)";
      g.fillRect(x + 4, y + T - 7, T - 8, 4);
      g.font = "800 20px Fredoka, system-ui, sans-serif";
      g.textAlign = "center";
      g.fillStyle = "rgba(255,255,255,0.92)";
      g.fillText(LETTERS[(c * 3 + row) % LETTERS.length], x + T / 2, y + T / 2 + 7);
    } else if (kind === GIFT) {
      const bob = Math.sin(state.time * 4 + c) * 1.5;
      roundRect(g, x + 2, y + 4 + bob, T - 4, T - 6, 7);
      g.fillStyle = "#ef4444";
      g.fill();
      g.fillStyle = "#fde047";
      g.fillRect(x + T / 2 - 4, y + 4 + bob, 8, T - 6);
      g.fillRect(x + 2, y + T / 2 - 3 + bob, T - 4, 7);
      g.beginPath();
      g.ellipse(x + T / 2 - 7, y + 3 + bob, 7, 4, -0.4, 0, Math.PI * 2);
      g.ellipse(x + T / 2 + 7, y + 3 + bob, 7, 4, 0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.5)";
      g.fillRect(x + 7, y + 9 + bob, 5, 9);
    } else if (kind === OPENED) {
      roundRect(g, x + 2, y + 4, T - 4, T - 6, 6);
      g.fillStyle = "#c08a52";
      g.fill();
      g.fillStyle = "#a16207";
      g.fillRect(x + T / 2 - 3, y + 4, 6, T - 6);
      g.strokeStyle = "rgba(15,23,42,0.2)";
      g.lineWidth = 2;
      roundRect(g, x + 2, y + 4, T - 4, T - 6, 6);
      g.stroke();
    }
  }

  function drawWorld(g) {
    const from = Math.max(0, colOf(state.cam) - 1);
    const to = Math.min(grid.length - 1, colOf(state.cam + W) + 1);
    // ground: one dirt column + grass on top
    for (let c = from; c <= to; c += 1) {
      const col = grid[c];
      for (let row = 0; row < ROWS; row += 1) {
        if (col[row] !== DIRT) continue;
        const x = c * T;
        const y = rowTop(row);
        if (row === 0 || col[row - 1] !== DIRT) {
          g.fillStyle = "#b45309";
          g.fillRect(x, y, T + 0.5, H - y + 10);
          g.fillStyle = "#92400e";
          roundRect(g, x + 8 + (c % 3) * 6, y + 30, 9, 5, 2.5);
          g.fill();
          roundRect(g, x + 24 - (c % 2) * 10, y + 62, 11, 5, 2.5);
          g.fill();
          g.fillStyle = "#16a34a";
          g.fillRect(x, y, T + 0.5, 14);
          g.fillStyle = "#22c55e";
          g.fillRect(x, y, T + 0.5, 9);
          if (grid[c - 1]?.[row] !== DIRT) {
            g.fillStyle = "#15803d";
            g.fillRect(x, y, 3, H - y);
          }
          if (grid[c + 1]?.[row] !== DIRT) {
            g.fillStyle = "#78350f";
            g.fillRect(x + T - 3, y, 3, H - y);
          }
        }
      }
      for (let row = 0; row < ROWS; row += 1) {
        const kind = col[row];
        if (kind === BLOCK || kind === GIFT || kind === OPENED) drawTile(g, c, row, kind);
      }
    }
  }

  function drawFlag(g) {
    const { x, y } = world.flag;
    const s = world.shop;
    // toy shop
    if (s.x < state.cam + W + 200) {
      roundRect(g, s.x, y - 120, 150, 120, 10);
      g.fillStyle = "#fff7ed";
      g.fill();
      for (let i = 0; i < 6; i += 1) {
        g.fillStyle = i % 2 ? "#ffffff" : "#ec4899";
        g.beginPath();
        g.moveTo(s.x - 6 + i * 27, y - 120);
        g.lineTo(s.x - 6 + (i + 1) * 27, y - 120);
        g.lineTo(s.x - 6 + (i + 1) * 27, y - 104);
        g.quadraticCurveTo(s.x - 6 + i * 27 + 13.5, y - 92, s.x - 6 + i * 27, y - 104);
        g.closePath();
        g.fill();
      }
      g.fillStyle = COLORS.brand;
      g.beginPath();
      g.moveTo(s.x - 14, y - 120);
      g.lineTo(s.x + 75, y - 168);
      g.lineTo(s.x + 164, y - 120);
      g.closePath();
      g.fill();
      roundRect(g, s.x + 56, y - 62, 38, 62, 8);
      g.fillStyle = "#4338ca";
      g.fill();
      g.fillStyle = COLORS.sun;
      g.beginPath();
      g.arc(s.x + 86, y - 30, 3, 0, Math.PI * 2);
      g.fill();
      roundRect(g, s.x + 12, y - 80, 32, 28, 6);
      g.fillStyle = "#bae6fd";
      g.fill();
      roundRect(g, s.x + 106, y - 80, 32, 28, 6);
      g.fill();
      drawStar(g, s.x + 75, y - 140, 10, COLORS.sun);
    }
    // pole + flag
    g.fillStyle = "#e2e8f0";
    g.fillRect(x - 3, y - 250, 6, 250);
    g.fillStyle = COLORS.sun;
    g.beginPath();
    g.arc(x, y - 254, 7, 0, Math.PI * 2);
    g.fill();
    const raised = state.over === "win" ? Math.min(1, (1.8 - state.endIn) / 0.8) : 0;
    const fy = y - 120 - raised * 110;
    const wave = Math.sin(state.time * 5) * 5;
    g.fillStyle = "#ec4899";
    g.beginPath();
    g.moveTo(x + 3, fy - 22);
    g.quadraticCurveTo(x + 34, fy - 18 + wave, x + 66, fy - 10 + wave);
    g.quadraticCurveTo(x + 34, fy + 2 + wave, x + 3, fy + 20);
    g.closePath();
    g.fill();
    drawStar(g, x + 26, fy - 1 + wave * 0.5, 8, "#ffffff");
    roundRect(g, x - 16, y - 12, 32, 12, 4);
    g.fillStyle = "#64748b";
    g.fill();
  }

  function drawProps(g) {
    for (const k of world.spikes) {
      const n = Math.max(2, Math.round(k.w / 15));
      const w = k.w / n;
      for (let i = 0; i < n; i += 1) {
        g.fillStyle = "#cbd5e1";
        g.beginPath();
        g.moveTo(k.x + i * w, k.y);
        g.lineTo(k.x + i * w + w / 2, k.y - 22);
        g.lineTo(k.x + (i + 1) * w, k.y);
        g.closePath();
        g.fill();
        g.fillStyle = "#64748b";
        g.beginPath();
        g.moveTo(k.x + i * w + w / 2, k.y - 22);
        g.lineTo(k.x + (i + 1) * w, k.y);
        g.lineTo(k.x + i * w + w / 2, k.y);
        g.closePath();
        g.fill();
      }
    }
    for (const s of world.springs) {
      const h = 22 - (s.squash > 0 ? Math.sin((s.squash / 0.25) * Math.PI) * 10 : 0);
      g.fillStyle = "#334155";
      roundRect(g, s.x - 18, s.y - 5, 36, 5, 2);
      g.fill();
      g.strokeStyle = "#94a3b8";
      g.lineWidth = 3;
      g.beginPath();
      for (let i = 0; i <= 4; i += 1) g.lineTo(s.x + (i % 2 ? 10 : -10), s.y - 5 - (i / 4) * (h - 8));
      g.stroke();
      roundRect(g, s.x - 18, s.y - h - 3, 36, 8, 4);
      g.fillStyle = "#f43f5e";
      g.fill();
    }
    for (const m of world.movers) {
      roundRect(g, m.x, m.y, m.w, 18, 6);
      g.fillStyle = "#a16207";
      g.fill();
      g.fillStyle = "#d97706";
      g.fillRect(m.x + 4, m.y + 2, m.w - 8, 5);
      g.fillStyle = "#78350f";
      for (const bx of [m.x + 10, m.x + m.w - 10]) {
        g.beginPath();
        g.arc(bx, m.y + 11, 2.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    for (const c of world.coins) {
      if (c.taken) continue;
      const spin = Math.abs(Math.cos(c.t * 3)) * 0.8 + 0.2;
      g.save();
      g.translate(c.x, c.y);
      g.scale(spin, 1);
      g.fillStyle = "#f59e0b";
      g.beginPath();
      g.arc(0, 0, 12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = COLORS.sun;
      g.beginPath();
      g.arc(0, 0, 9, 0, Math.PI * 2);
      g.fill();
      drawStar(g, 0, 0, 5.5, "#fff7ed");
      g.restore();
    }
  }

  function drawEyes(g, x, y, face, angry) {
    for (const side of [-1, 1]) {
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(x + side * 5, y, 4.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = COLORS.ink;
      g.beginPath();
      g.arc(x + side * 5 + face * 1.5, y + 0.8, 2, 0, Math.PI * 2);
      g.fill();
      if (angry) {
        g.strokeStyle = COLORS.ink;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + side * 9, y - 6);
        g.lineTo(x + side * 2, y - 3.5);
        g.stroke();
      }
    }
  }

  function drawEnemy(g, e) {
    const face = e.vx >= 0 ? 1 : -1;
    g.save();
    g.translate(e.x, e.y);
    if (e.dead > 0) {
      g.globalAlpha = Math.max(0, 1 - e.dead / 0.45);
      g.scale(1.2, 0.35);
    }
    if (e.kind === "car") {
      // wind-up toy car
      roundRect(g, -18, -24, 36, 17, 7);
      g.fillStyle = "#ef4444";
      g.fill();
      roundRect(g, -10, -34, 20, 13, 5);
      g.fillStyle = "#fecaca";
      g.fill();
      drawEyes(g, face * 2, -27, face, true);
      g.fillStyle = "#1f2937";
      for (const wx of [-10, 10]) {
        g.beginPath();
        g.arc(wx, -6, 6, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#94a3b8";
      for (const wx of [-10, 10]) {
        g.beginPath();
        g.arc(wx, -6, 2.4, 0, Math.PI * 2);
        g.fill();
      }
      const turn = Math.cos(e.t * 8);
      g.fillStyle = "#fbbf24";
      g.fillRect(-face * 18 - 2, -24, 4, 6);
      g.beginPath();
      g.ellipse(-face * 18 - 6 * turn, -27, Math.abs(6 * turn) + 1, 3.5, 0, 0, Math.PI * 2);
      g.ellipse(-face * 18 + 6 * turn, -27, Math.abs(6 * turn) + 1, 3.5, 0, 0, Math.PI * 2);
      g.fill();
    } else if (e.kind === "ball") {
      // bouncing beach ball
      const r = 15;
      g.fillStyle = "#f43f5e";
      g.beginPath();
      g.arc(0, -r, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fde047";
      g.beginPath();
      g.ellipse(0, -r, 8, r, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#38bdf8";
      g.beginPath();
      g.ellipse(0, -r, 3, r, 0, 0, Math.PI * 2);
      g.fill();
      drawEyes(g, face * 2, -r - 2, face, true);
    } else {
      // paper plane
      g.scale(face, 1);
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(22, 0);
      g.lineTo(-18, -12);
      g.lineTo(-10, 0);
      g.lineTo(-18, 12);
      g.closePath();
      g.fill();
      g.fillStyle = "#cbd5e1";
      g.beginPath();
      g.moveTo(22, 0);
      g.lineTo(-10, 0);
      g.lineTo(-18, 12);
      g.closePath();
      g.fill();
      g.fillStyle = COLORS.ink;
      g.beginPath();
      g.arc(6, -3, 2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawHero(g) {
    const p = state.p;
    if (state.over === "lose" && state.reason === "hearts" && p.y > H) return;
    if (p.inv > 0 && Math.floor(p.inv * 10) % 2 === 0) return;
    const moving = p.ground && Math.abs(p.vx) > 10;
    const swing = moving ? Math.sin(p.run) * 6 : 0;
    const air = !p.ground;
    const squash = p.squash > 0 ? 1 - p.squash : 0;
    g.save();
    g.translate(p.x, p.y);
    g.scale(p.face * (1 + squash * 0.12), 1 - squash * 0.12);
    // shadow on the ground
    if (p.ground) {
      g.fillStyle = "rgba(15,23,42,0.18)";
      g.beginPath();
      g.ellipse(0, 0, 15, 3.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    // legs
    g.fillStyle = COLORS.brandDark;
    roundRect(g, -10 + swing * 0.5, air ? -14 : -12, 8, air ? 10 : 12, 4);
    g.fill();
    roundRect(g, 2 - swing * 0.5, air ? -16 : -12, 8, air ? 10 : 12, 4);
    g.fill();
    // wind-up key on the back
    const turn = Math.cos(state.time * (moving ? 14 : 4));
    g.fillStyle = COLORS.sun;
    g.fillRect(-18, -27, 5, 4);
    g.beginPath();
    g.ellipse(-20, -30 + turn * 4, 3.5, Math.abs(4 * turn) + 1, 0, 0, Math.PI * 2);
    g.ellipse(-20, -22 - turn * 4, 3.5, Math.abs(4 * turn) + 1, 0, 0, Math.PI * 2);
    g.fill();
    // body
    roundRect(g, -13, -32, 26, 22, 8);
    g.fillStyle = COLORS.brand;
    g.fill();
    roundRect(g, -7, -27, 14, 10, 4);
    g.fillStyle = COLORS.sun;
    g.fill();
    g.fillStyle = COLORS.coral;
    g.beginPath();
    g.arc(-2, -23, 2.4, 0, Math.PI * 2);
    g.arc(2, -23, 2.4, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(-4.3, -22.2);
    g.lineTo(0, -18.5);
    g.lineTo(4.3, -22.2);
    g.closePath();
    g.fill();
    // arm
    g.fillStyle = COLORS.brandDark;
    roundRect(g, 6 - swing * 0.4, air ? -38 : -28, 6, 12, 3);
    g.fill();
    // head
    roundRect(g, -14, -48, 28, 18, 8);
    g.fillStyle = "#6366f1";
    g.fill();
    roundRect(g, -9, -44, 20, 10, 5);
    g.fillStyle = COLORS.ink;
    g.fill();
    const blink = Math.sin(state.time * 1.3) > 0.985 ? 0.3 : 1;
    g.fillStyle = "#67e8f9";
    roundRect(g, -4, -42, 4, 6 * blink, 2);
    g.fill();
    roundRect(g, 4, -42, 4, 6 * blink, 2);
    g.fill();
    // antenna
    g.strokeStyle = COLORS.brandDark;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -48);
    g.lineTo(0, -55);
    g.stroke();
    g.fillStyle = COLORS.coral;
    g.beginPath();
    g.arc(0, -57, 3.6 + Math.sin(state.time * 6) * 0.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function drawTrack(g) {
    // how far to the flag
    const x0 = 70;
    const x1 = W - 70;
    const y = 146;
    const k = clamp(state.p.x / world.flag.x, 0, 1);
    g.globalAlpha = 0.9;
    g.fillStyle = "rgba(15,23,42,0.35)";
    roundRect(g, x0, y - 3, x1 - x0, 6, 3);
    g.fill();
    g.fillStyle = "#ffffff";
    roundRect(g, x0, y - 3, (x1 - x0) * k, 6, 3);
    g.fill();
    g.fillStyle = "#ec4899";
    g.beginPath();
    g.moveTo(x1 + 2, y - 14);
    g.lineTo(x1 + 16, y - 9);
    g.lineTo(x1 + 2, y - 4);
    g.closePath();
    g.fill();
    g.fillStyle = "#ffffff";
    g.fillRect(x1, y - 14, 2, 17);
    g.fillStyle = COLORS.brand;
    g.beginPath();
    g.arc(x0 + (x1 - x0) * k, y, 7, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffffff";
    g.lineWidth = 2;
    g.stroke();
    g.globalAlpha = 1;
  }

  function draw(g) {
    g.save();
    if (state.shake > 0) g.translate(rand(-4, 4) * state.shake * 2, rand(-4, 4) * state.shake * 2);
    drawBackdrop(g);
    g.save();
    g.translate(-Math.round(state.cam), 0);
    drawFlag(g);
    drawWorld(g);
    drawProps(g);
    for (const e of world.enemies) {
      if (Math.abs(e.x - state.cam - W / 2) < W) drawEnemy(g, e);
    }
    drawHero(g);
    particles.draw(g);
    g.restore();
    g.restore();
    if (!state.over) {
      drawClock(g, state.timeLeft, level.time);
      drawTrack(g);
    }
  }

  const press = (down) => {
    if (down && !state.keys.jump) state.p.buffer = BUFFER;
    state.keys.jump = down;
  };

  return {
    update,
    draw,
    level,
    /** Tap anywhere on the board to jump (hold for a higher jump). */
    pointerDown: () => press(true),
    pointerMove() {},
    pointerUp: () => press(false),
    /** name: "left" | "right" | "jump" */
    key(name, down) {
      if (name === "jump") press(down);
      else if (name in state.keys) state.keys[name] = down;
    },
    input: {
      setLeft: (value) => (state.keys.left = value),
      setRight: (value) => (state.keys.right = value),
      setJump: (value) => press(value),
    },
    release() {
      state.keys = { left: false, right: false, jump: false };
    },
    peek: () => ({ ...state, world, goal }),
  };
}
