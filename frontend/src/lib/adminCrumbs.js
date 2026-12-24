"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * The last breadcrumb on a detail screen ("Umair Shafique", "Dino Blast Pinball"). The screen knows
 * the name once its data loads; the admin header reads it from here.
 */
let label = "";
const listeners = new Set();

function emit() {
  for (const fn of listeners) fn();
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Read the current detail name (empty when the screen has not given one). */
export function useCrumbLabel() {
  return useSyncExternalStore(subscribe, () => label, () => "");
}

/** Call from a detail screen with its record's name; cleared when the screen closes. */
export function useAdminCrumb(name) {
  useEffect(() => {
    const next = String(name || "").trim();
    if (label !== next) {
      label = next;
      emit();
    }
    return () => {
      if (label === next) {
        label = "";
        emit();
      }
    };
  }, [name]);
}
