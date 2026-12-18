"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { apiFetch } from "@/lib/browser";

export const DEFAULT_REWARD_SETTINGS = {
  enabled: true,
  perStage: 10,
  dailyCap: 30,
  monthlyCap: 200,
  maxPercent: 10,
  minOrder: 1000,
  expiryDays: 60,
};

/**
 * Play & Earn wallet for the signed-in customer.
 * status: "loading" | "guest" | "ready" | "unavailable" (signed in, but the coin server did not answer). Guests still get the rules (settings) so the page can explain them.
 */
async function loadRewards() {
  const [settingsResult, meResult] = await Promise.allSettled([apiFetch("/rewards/settings"), apiFetch("/rewards/me")]);
  const settings =
    settingsResult.status === "fulfilled" && settingsResult.value?.settings
      ? { ...DEFAULT_REWARD_SETTINGS, ...settingsResult.value.settings }
      : DEFAULT_REWARD_SETTINGS;
  if (meResult.status === "fulfilled") {
    return { status: "ready", summary: meResult.value, settings: { ...settings, ...(meResult.value.settings || {}) } };
  }
  // 401 = not signed in. Anything else (server down / not updated yet): check who this is before calling them a guest.
  if (meResult.reason?.status !== 401) {
    const signedIn = await apiFetch("/auth/me").then(() => true, () => false);
    if (signedIn) return { status: "unavailable", summary: null, settings };
  }
  return { status: "guest", summary: null, settings };
}

export function useRewards() {
  const [state, setState] = useState({ status: "loading", summary: null, settings: DEFAULT_REWARD_SETTINGS });

  const refresh = useCallback(() => loadRewards().then(setState), []);

  useEffect(() => {
    let alive = true;
    const load = () =>
      loadRewards().then((next) => {
        if (alive) setState(next);
      });
    load();
    // Coming back to the tab (e.g. after signing in elsewhere, or the server came back): check again.
    const onFocus = () => {
      if (!document.hidden) load();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      alive = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  return { ...state, refresh };
}

/* ---------- stage progress on this device (localStorage), safe for server render ---------- */

const PROGRESS_KEY = "mastimall-game-progress";
const PROGRESS_EVENT = "mastimall:game-progress";

function subscribe(callback) {
  window.addEventListener(PROGRESS_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(PROGRESS_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function snapshot() {
  try {
    return window.localStorage.getItem(PROGRESS_KEY) || "{}";
  } catch {
    return "{}";
  }
}

/** { tank: highestStageCleared, plane: ... } */
export function useGameProgress() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "{}");
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

export function notifyProgress() {
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}
