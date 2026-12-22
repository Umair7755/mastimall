import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * The signed-in shopper. The website keeps its session in a cookie; the app keeps the same
 * 30-day token here and sends it as `Authorization: Bearer <token>` (see lib/api.js).
 * user: { id, name, email, phone, role, hasPassword, avatar } exactly as the store API returns it.
 */
export const useAuth = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token: token || null, user: user || null }),
      setUser: (user) => set((state) => ({ user: state.token ? user || null : null })),
      signOut: () => set({ token: null, user: null }),
    }),
    {
      name: "mastimall-auth",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ token: state.token, user: state.user }),
    }
  )
);

/** The current token for non-React code (null when signed out). */
export function getAuthToken() {
  return useAuth.getState().token || null;
}
