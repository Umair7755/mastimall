import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * Game feedback in the app: short vibrations instead of the website's beeps (no sound files to ship).
 * The shared core calls these; fast repeats (every shot) stay silent so the phone is not buzzing all the time.
 */
let enabled = true;
let lastPop = 0;

export function setGameBuzz(value) {
  enabled = Boolean(value);
}

function run(fn) {
  if (!enabled || Platform.OS === "web") return;
  fn().catch(() => null);
}

export const appSfx = {
  shoot() {},
  cannon() {},
  pop() {
    const now = Date.now();
    if (now - lastPop < 90) return;
    lastPop = now;
    run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },
  boom() {},
  hurt: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  star: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  win: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  lose: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
  coin: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  tick: () => run(() => Haptics.selectionAsync()),
};
