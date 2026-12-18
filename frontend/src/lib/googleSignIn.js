"use client";

import { apiFetch } from "@/lib/browser";

let configPromise = null;
let scriptPromise = null;
let initializedFor = "";
let handler = null;

/** The store's Google client id from the API ("" when Google sign-in is not set up). */
export function googleClientId() {
  if (!configPromise) {
    configPromise = fetch("/api/auth/google/config")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => String(data?.clientId || ""))
      .catch(() => "");
  }
  return configPromise;
}

function loadScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("Google sign-in could not load"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/** Send Google's credential to our API, which signs the shopper in. */
export async function signInWithCredential(credential) {
  return apiFetch("/auth/google", { method: "POST", body: JSON.stringify({ credential }) });
}

/**
 * Ready Google Identity Services once per page. `onCredential` gets Google's credential;
 * the last caller wins (One Tap and the account page button never show together).
 * Returns the `google.accounts.id` API, or null when Google sign-in is off or cannot load.
 */
export async function readyGoogle(onCredential) {
  // Fetch the key and Google's script side by side.
  const script = loadScript().then(
    () => true,
    () => false
  );
  const clientId = await googleClientId();
  if (!clientId || !(await script)) return null;
  const api = window.google?.accounts?.id;
  if (!api) return null;
  handler = onCredential;
  if (initializedFor !== clientId) {
    api.initialize({
      client_id: clientId,
      callback: (response) => handler?.(response?.credential || ""),
      auto_select: false,
      cancel_on_tap_outside: true,
      itp_support: true,
      use_fedcm_for_prompt: true,
      context: "signin",
    });
    initializedFor = clientId;
  }
  return api;
}
