"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { signalBlacklisted } from "@/components/access/AccessGate";
import { apiFetch, isBlacklistedError } from "@/lib/browser";
import { readyGoogle, signInWithCredential } from "@/lib/googleSignIn";

/** Pages where the box would get in the way (sign-in has its own Google button; checkout needs focus). */
const SKIP = ["/admin", "/account", "/checkout", "/order"];

/**
 * Google One Tap: a small "Continue as …" box for shoppers who are not signed in.
 * One tap signs them in with their Google name and email. Closing it is fine: Google waits before showing it again.
 */
export function GoogleOneTap() {
  const pathname = usePathname() || "/";
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current || SKIP.some((p) => pathname.startsWith(p))) return undefined;
    let alive = true;
    const timer = window.setTimeout(async () => {
      // Signed in already? Then nothing to offer.
      const signedIn = await apiFetch("/auth/me").then(
        () => true,
        () => false
      );
      if (!alive || signedIn || shown.current) return;
      const api = await readyGoogle(async (credential) => {
        if (!credential) return;
        try {
          await signInWithCredential(credential);
          window.location.reload();
        } catch (error) {
          if (isBlacklistedError(error)) signalBlacklisted(error.message);
        }
      });
      if (!alive || !api) return;
      shown.current = true;
      api.prompt();
    }, 2500);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [pathname]);

  return null;
}
