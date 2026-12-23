import * as Haptics from "expo-haptics";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { Platform } from "react-native";

/**
 * Game sounds in the app: the website's synthesized beeps, rendered to small WAV files (assets/sfx),
 * plus short vibrations. Both can be switched off from the game's HUD.
 */
const FILES = {
  shoot: require("../../../assets/sfx/shoot.wav"),
  cannon: require("../../../assets/sfx/cannon.wav"),
  jump: require("../../../assets/sfx/jump.wav"),
  pop: require("../../../assets/sfx/pop.wav"),
  boom: require("../../../assets/sfx/boom.wav"),
  hurt: require("../../../assets/sfx/hurt.wav"),
  star: require("../../../assets/sfx/star.wav"),
  win: require("../../../assets/sfx/win.wav"),
  coin: require("../../../assets/sfx/coin.wav"),
  tick: require("../../../assets/sfx/tick.wav"),
  lose: require("../../../assets/sfx/lose.wav"),
};
/** Sounds that repeat quickly get a few players, so a new one does not cut the last one off. */
const COPIES = { shoot: 3, cannon: 3, pop: 4, coin: 3, jump: 2 };

let soundOn = true;
let buzzOn = true;
let pools = null;
let lastPop = 0;

export function setGameSound(value) {
  soundOn = Boolean(value);
}

export function setGameBuzz(value) {
  buzzOn = Boolean(value);
}

/** Create the players once (when a game screen opens), not at app start. */
export function loadGameSounds() {
  if (pools) return;
  pools = {};
  setAudioModeAsync({
    interruptionMode: "mixWithOthers",
    shouldPlayInBackground: false,
  }).catch(() => null);
  Object.entries(FILES).forEach(([name, file]) => {
    const players = [];
    for (let i = 0; i < (COPIES[name] || 1); i++) {
      try {
        const player = createAudioPlayer(file);
        player.volume = 1;
        players.push(player);
      } catch {
        /* no audio on this device: stay silent */
      }
    }
    pools[name] = { players, next: 0 };
  });
}

function play(name) {
  if (!soundOn) return;
  if (!pools) loadGameSounds();
  const pool = pools[name];
  if (!pool || !pool.players.length) return;
  const player = pool.players[pool.next];
  pool.next = (pool.next + 1) % pool.players.length;
  try {
    player.seekTo(0).catch(() => null);
    player.play();
  } catch {
    /* ignore a failed sound */
  }
}

function buzz(fn) {
  if (!buzzOn || Platform.OS === "web") return;
  fn().catch(() => null);
}

export const appSfx = {
  shoot: () => play("shoot"),
  cannon: () => play("cannon"),
  jump: () => play("jump"),
  pop() {
    play("pop");
    const now = Date.now();
    if (now - lastPop < 90) return;
    lastPop = now;
    buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },
  boom: () => play("boom"),
  hurt() {
    play("hurt");
    buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
  },
  star() {
    play("star");
    buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  },
  win() {
    play("win");
    buzz(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    );
  },
  lose() {
    play("lose");
    buzz(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    );
  },
  coin() {
    play("coin");
    buzz(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    );
  },
  tick() {
    play("tick");
    buzz(() => Haptics.selectionAsync());
  },
};
