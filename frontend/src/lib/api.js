/** Server-side fetch against the Express API. The browser uses /api via a rewrite. */

// While the site is being built, the API may still be starting (deploys run side by side, and
// Render's free plan sleeps). Wait for it instead of failing the build: about 1.5 minutes in all.
const BUILD_WAITS = [3000, 5000, 8000, 12000, 15000, 20000, 25000];
// On live requests, try once more after a short pause.
const LIVE_WAITS = [1500];
const RETRY_STATUSES = new Set([502, 503, 504]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function apiGet(path) {
  const base = process.env.API_URL || "http://127.0.0.1:4000/api";
  const waits = process.env.NEXT_PHASE === "phase-production-build" ? BUILD_WAITS : LIVE_WAITS;
  for (let attempt = 0; ; attempt += 1) {
    let response;
    try {
      response = await fetch(`${base}${path}`, {
        headers: { accept: "application/json" },
        // Rely on `"use cache"` + tags in data.js — don't keep a second Next fetch cache.
        cache: "no-store",
      });
    } catch (error) {
      // API not reachable yet (starting up).
      if (attempt < waits.length) {
        await sleep(waits[attempt]);
        continue;
      }
      throw error;
    }
    if (RETRY_STATUSES.has(response.status) && attempt < waits.length) {
      await sleep(waits[attempt]);
      continue;
    }
    if (response.status === 404) return null;
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || `The store API returned ${response.status}.`);
    }
    return response.json();
  }
}
