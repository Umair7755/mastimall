/**
 * Keep shoppers inside the store when they land straight on an inner page
 * (Google, WhatsApp, a shared link). Without this, Back leaves the site at once.
 *
 * How: the landing history entry is marked, and a copy of it is pushed on top.
 * Pressing Back pops to the marked entry, and the store then moves to the parent
 * page (category or home) in place of that entry. Back from there leaves the site.
 */
const GUARD_KEY = "masti-back-guard-v1";
const LANDING_FLAG = "mastiLanding";

/** Top-level sections that are not departments: their parent is the home page. */
const ROOT_SECTIONS = new Set([
  "for",
  "age",
  "budget",
  "order",
  "track",
  "account",
  "cart",
  "checkout",
  "wishlist",
  "search",
  "sales",
  "privacy",
  "terms",
  "returns",
  "shipping",
  "delivery-terms",
]);

export function parentPath(pathname) {
  const parts = String(pathname || "/").split("/").filter(Boolean);
  if (parts.length <= 1 || ROOT_SECTIONS.has(parts[0])) return "/";
  // Department pages: product → its category, category → department.
  return `/${parts.slice(0, -1).join("/")}`;
}

function cameFromOutside() {
  try {
    return !document.referrer || new URL(document.referrer).origin !== window.location.origin;
  } catch {
    return true;
  }
}

/** Install once per tab, only for an outside landing on an inner page. */
export function installBackGuard(pathname) {
  if (typeof window === "undefined") return;
  if (!pathname || pathname === "/" || pathname.startsWith("/admin")) return;
  try {
    if (sessionStorage.getItem(GUARD_KEY) === "1") return;
    sessionStorage.setItem(GUARD_KEY, "1");
  } catch {
    return;
  }
  if (!cameFromOutside()) return;
  const url = window.location.href;
  const state = window.history.state || {};
  // Spreading the router's own state keeps Next.js able to restore both entries.
  window.history.replaceState({ ...state, [LANDING_FLAG]: true }, "", url);
  window.history.pushState({ ...state, [LANDING_FLAG]: false }, "", url);
}

/** True when a popstate brought the shopper back to the marked landing entry. */
export function isLandingPop(event) {
  return Boolean(event?.state?.[LANDING_FLAG]);
}
