/**
 * Pre-launch mode: visitors see one light "launching soon" page instead of the store.
 * Host settings (read when the server starts, so save + redeploy after a change):
 *   PRELAUNCH=true            on; remove it or set false on launch day
 *   PRELAUNCH_VIDEO=<link>    the teaser on YouTube (any YouTube link works)
 * Whoever opened the secret admin entrance in their browser keeps seeing the real store.
 */
export const PRELAUNCH_PATH = "/prelaunch";

/** Still open: sign up, existing orders, and the pages that explain who we are. */
const OPEN = ["/account", "/order", "/track", "/about", "/terms", "/privacy", "/returns", "/shipping", "/delivery-terms"];

export const prelaunchOn = () => /^(1|true|on|yes)$/i.test(String(process.env.PRELAUNCH || "").trim());

export const openInPrelaunch = (pathname) => OPEN.some((path) => pathname === path || pathname.startsWith(`${path}/`));

/** Any YouTube link → { id, tall }, or null. Only a clean video id ever reaches the page. */
export function teaserVideo(link = process.env.PRELAUNCH_VIDEO) {
  const text = String(link || "").trim();
  const match = text.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:shorts\/|embed\/|live\/|watch\?(?:[^#\s]*&)?v=))([\w-]{11})(?![\w-])/i);
  return match ? { id: match[1], tall: /\/shorts\//i.test(text) } : null;
}
