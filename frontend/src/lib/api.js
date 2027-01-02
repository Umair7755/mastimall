/** Server-side fetch against the Express API. The browser uses /api via a rewrite. */

// While the site is being built, the API may still be starting (deploys run side by side, and
// Render's free plan sleeps), so wait for it. Next stops a "use cache" function after 50 seconds
// during the build, so one call never takes longer than BUILD_BUDGET, waits included.
const BUILD_WAITS = [2000, 4000, 6000, 8000, 10000];
const BUILD_BUDGET = 40000;
// One stuck request must leave time to ask again, or a single lost answer fails the whole deploy.
const BUILD_TRY = 11000;
// On live requests, try once more after a short pause.
const LIVE_WAITS = [1500];
const LIVE_BUDGET = 60000;
const RETRY_STATUSES = new Set([502, 503, 504]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function apiGet(path) {
  const base = process.env.API_URL || "http://127.0.0.1:4000/api";
  const building = process.env.NEXT_PHASE === "phase-production-build";
  const waits = building ? BUILD_WAITS : LIVE_WAITS;
  const deadline = Date.now() + (building ? BUILD_BUDGET : LIVE_BUDGET);
  // Wait before the next try only if there is still time for it and one more request.
  const canRetry = (attempt) => attempt < waits.length && Date.now() + waits[attempt] + 3000 < deadline;

  for (let attempt = 0; ; attempt += 1) {
    let response;
    try {
      response = await fetch(`${base}${path}`, {
        headers: { accept: "application/json" },
        // Rely on `"use cache"` + tags in data.js — don't keep a second Next fetch cache.
        cache: "no-store",
        // A hanging request must not use up the whole time.
        signal: AbortSignal.timeout(Math.max(1000, Math.min(building ? BUILD_TRY : LIVE_BUDGET, deadline - Date.now()))),
      });
    } catch (error) {
      // API not reachable yet (starting up), or it did not answer in time.
      if (canRetry(attempt)) {
        await sleep(waits[attempt]);
        continue;
      }
      throw new Error(`The store API at ${base} did not answer (${error.name}).`);
    }
    if (RETRY_STATUSES.has(response.status) && canRetry(attempt)) {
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
