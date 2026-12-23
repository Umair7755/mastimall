/** Tiny synthesized sound effects (no audio files). Off when the player mutes. */
let context = null;
let muted = false;

export function setMuted(value) {
  muted = Boolean(value);
  try {
    window.localStorage.setItem("mastimall-game-muted", muted ? "1" : "0");
  } catch {
    /* optional */
  }
}

export function readMuted() {
  try {
    muted = window.localStorage.getItem("mastimall-game-muted") === "1";
  } catch {
    muted = false;
  }
  return muted;
}

function ctx() {
  if (muted || typeof window === "undefined") return null;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  if (!context) context = new Audio();
  if (context.state === "suspended") context.resume().catch(() => null);
  return context;
}

function tone({ freq = 440, to = freq, time = 0.12, type = "square", volume = 0.06, delay = 0 }) {
  const audio = ctx();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + time);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + time);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + time + 0.02);
}

export const sfx = {
  shoot: () => tone({ freq: 880, to: 320, time: 0.09, type: "square", volume: 0.035 }),
  cannon: () => tone({ freq: 220, to: 70, time: 0.18, type: "sawtooth", volume: 0.05 }),
  jump: () => tone({ freq: 300, to: 760, time: 0.14, type: "square", volume: 0.035 }),
  pop: () => tone({ freq: 520, to: 1200, time: 0.1, type: "triangle", volume: 0.07 }),
  boom: () => tone({ freq: 160, to: 40, time: 0.35, type: "sawtooth", volume: 0.08 }),
  hurt: () => tone({ freq: 300, to: 90, time: 0.3, type: "square", volume: 0.06 }),
  star: () => {
    tone({ freq: 660, time: 0.08, type: "triangle", volume: 0.06 });
    tone({ freq: 990, time: 0.12, type: "triangle", volume: 0.06, delay: 0.08 });
  },
  win: () => [523, 659, 784, 1046].forEach((freq, i) => tone({ freq, time: 0.18, type: "triangle", volume: 0.07, delay: i * 0.12 })),
  coin: () => {
    tone({ freq: 988, time: 0.07, type: "square", volume: 0.045 });
    tone({ freq: 1319, time: 0.25, type: "square", volume: 0.045, delay: 0.07 });
  },
  tick: () => tone({ freq: 1200, to: 1100, time: 0.05, type: "square", volume: 0.03 }),
  lose: () => [392, 330, 262].forEach((freq, i) => tone({ freq, time: 0.22, type: "triangle", volume: 0.06, delay: i * 0.16 })),
};
