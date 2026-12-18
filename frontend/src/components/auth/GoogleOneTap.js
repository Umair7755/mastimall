"use client";

import { useEffect, useRef, useState } from "react";
import { preconnect, preload } from "react-dom";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { signalBlacklisted } from "@/components/access/AccessGate";
import { apiFetch, isBlacklistedError } from "@/lib/browser";
import { cn } from "@/lib/cn";
import { readyGoogle, signInWithCredential } from "@/lib/googleSignIn";

/** Pages where the card would get in the way (sign-in has its own Google button; checkout needs focus). */
const SKIP = ["/admin", "/account", "/checkout", "/order"];
const HIDE_KEY = "mm_signin_card_hidden_until";
const HIDE_DAYS = 2;
const SHOW_AFTER_MS = 900;

function hiddenForNow() {
  try {
    return Number(window.localStorage.getItem(HIDE_KEY) || 0) > Date.now();
  } catch {
    return false;
  }
}

function hideForAWhile() {
  try {
    window.localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 86400000));
  } catch {
    // private mode: it just shows again next visit
  }
}

/**
 * Sign-in card for shoppers who are not signed in. It holds Google's own button, which reads
 * "Continue as Ayesha" with her photo when she is signed in to Google, so it is still one tap.
 * (Google's floating One Tap popup is not used: Google hides it for days after one close, so it
 * would rarely show.) Closing the card hides it for two days.
 */
export function GoogleOneTap() {
  const pathname = usePathname() || "/";
  const skip = SKIP.some((p) => pathname.startsWith(p));
  const [state, setState] = useState("idle"); // idle → shown → leaving | done
  const [apiReady, setApiReady] = useState(false);
  const [problem, setProblem] = useState("");
  const slot = useRef(null); // Google draws its button in here; React never puts children in it
  const [drawn, setDrawn] = useState(false);
  const rendered = useRef(false);
  // Start talking to Google while the page is still loading.
  if (!skip) {
    preconnect("https://accounts.google.com");
    // Download Google's script together with the page, so the button is ready when the card shows.
    preload("https://accounts.google.com/gsi/client", { as: "script" });
  }

  // Work out once per visit whether to offer it, and get Google ready in the background.
  useEffect(() => {
    if (skip || rendered.current) return undefined;
    let alive = true;
    const started = Date.now();
    (async () => {
      if (hiddenForNow()) return;
      const google = readyGoogle(async (credential) => {
          if (!credential) return;
          setProblem("");
          try {
            await signInWithCredential(credential);
            window.location.reload();
          } catch (error) {
            if (isBlacklistedError(error)) signalBlacklisted(error.message);
            else setProblem(error.message);
          }
        });
      const signedIn = await apiFetch("/auth/me").then(
        () => true,
        () => false
      );
      if (!alive || signedIn) return;
      const wait = Math.max(0, SHOW_AFTER_MS - (Date.now() - started));
      window.setTimeout(() => {
        if (alive && !hiddenForNow()) setState((s) => (s === "idle" ? "shown" : s));
      }, wait);
      const api = await google;
      if (!alive) return;
      // Google sign-in off or blocked: take the card away again.
      if (!api) setState("done");
      else setApiReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [skip]);

  // Draw Google's button into the card as soon as both are there.
  useEffect(() => {
    if (state !== "shown" || !apiReady || !slot.current || rendered.current) return;
    const api = window.google?.accounts?.id;
    if (!api) return;
    rendered.current = true;
    api.renderButton(slot.current, {
      type: "standard",
      theme: "filled_blue",
      size: "large",
      text: "continue_with",
      shape: "pill",
      logo_alignment: "left",
      width: Math.max(220, Math.min(400, slot.current.parentElement?.offsetWidth || 300)),
    });
    // Swap the placeholder for Google's button on the next frame.
    const id = window.requestAnimationFrame(() => setDrawn(true));
    return () => window.cancelAnimationFrame(id);
  }, [state, apiReady]);

  // Slide in on the next frame after mounting.
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (state !== "shown") return undefined;
    const id = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(id);
  }, [state]);

  function close() {
    hideForAWhile();
    setState("leaving");
    window.setTimeout(() => setState("done"), 250);
  }

  if (skip || state === "idle" || state === "done") return null;
  return (
    <div
      role="dialog"
      aria-label="Sign in with Google"
      className={cn(
        "hide-on-keyboard fixed inset-x-3 z-[55] mx-auto max-w-md transition duration-300 ease-out",
        "bottom-[calc(var(--mobile-chrome-bottom)+4rem)] sm:inset-x-auto sm:right-5 sm:w-[23rem] lg:bottom-24",
        state === "shown" && entered ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      )}
    >
      <div className="relative overflow-hidden rounded-2xl bg-white p-4 pr-11 shadow-lift ring-1 ring-line/70">
        <span className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-brand-soft/70" aria-hidden="true" />
        <button
          type="button"
          onClick={close}
          className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full text-ink-muted transition hover:bg-canvas hover:text-ink"
          aria-label="Not now"
        >
          <X size={18} aria-hidden="true" />
        </button>
        <p className="relative font-display text-lg font-semibold leading-tight text-ink">Sign in with one tap</p>
        <p className="relative mt-1 text-sm leading-snug text-ink-muted">Track your orders, keep your wishlist and save your Play &amp; Earn coins.</p>
        <div className="relative mt-3 min-h-11 w-full">
          {/* Placeholder until Google's own button arrives (a moment later). */}
          {drawn ? null : (
            <span className="flex h-11 w-full max-w-[400px] animate-pulse items-center gap-3 rounded-full bg-[#1a73e8] px-1.5 text-sm font-medium text-white/90" aria-hidden="true">
              <span className="h-8 w-8 rounded-full bg-white" />
              Continue with Google
            </span>
          )}
          <div ref={slot} className={drawn ? "flex justify-start" : "absolute inset-0 opacity-0"} />
        </div>
        {problem ? <p className="relative mt-2 text-sm text-red-600">{problem}</p> : null}
      </div>
    </div>
  );
}
