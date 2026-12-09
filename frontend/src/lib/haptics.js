/** Light device vibration when supported (phones). Safe no-op elsewhere. */
export function vibrateTap(pattern = [14, 36, 18]) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}
