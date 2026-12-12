"use client";

import { useEffect, useState } from "react";
import { useCart } from "@/store/cart";
import { useWishlist } from "@/store/wishlist";

/**
 * Wait until Zustand persist has rehydrated from localStorage.
 * Mount-only is not enough — persist can finish after the first client paint.
 */
function usePersistReady(api) {
  // Always start "not ready" so the first client render matches the server HTML
  // (the server never sees localStorage). Reading hasHydrated() here caused hydration errors.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const persist = api?.persist;
    if (!persist) {
      setReady(true);
      return undefined;
    }
    if (persist.hasHydrated?.()) {
      setReady(true);
      return undefined;
    }
    const unsub = persist.onFinishHydration?.(() => setReady(true));
    return typeof unsub === "function" ? unsub : undefined;
  }, [api]);

  return ready;
}

export function useHydrated() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}

export function useCartReady() {
  return usePersistReady(useCart);
}

export function useWishlistReady() {
  return usePersistReady(useWishlist);
}
