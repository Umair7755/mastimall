import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

/** Highest stage cleared per game on this phone (unlocks the next stage). Credits are checked on the server. */
export const useGameProgress = create(
  persist(
    (set) => ({
      cleared: {},
      /** Game sound effects. */
      sound: true,
      setSound: (value) => set({ sound: Boolean(value) }),
      /** Vibrate on hits, hurts and wins. */
      buzz: true,
      setBuzz: (value) => set({ buzz: Boolean(value) }),
      merge: (next) =>
        set((state) => {
          if (!next || typeof next !== "object") return state;
          const cleared = { ...state.cleared };
          let changed = false;
          Object.entries(next).forEach(([game, stage]) => {
            const value = Math.max(0, Math.min(5, Number(stage) || 0));
            if (value > (cleared[game] || 0)) {
              cleared[game] = value;
              changed = true;
            }
          });
          return changed ? { cleared } : state;
        }),
    }),
    {
      name: "mastimall-game-progress",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
