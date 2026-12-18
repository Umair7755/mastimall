/** Shared bits for Admin → Visitors. */
export function pkDay(offset = 0) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date(Date.now() + offset * 86400000));
}

export const RANGES = [
  { id: "today", label: "Today", range: () => ({ from: pkDay(), to: pkDay() }) },
  { id: "yesterday", label: "Yesterday", range: () => ({ from: pkDay(-1), to: pkDay(-1) }) },
  { id: "7d", label: "7 days", range: () => ({ from: pkDay(-6), to: pkDay() }) },
  { id: "30d", label: "30 days", range: () => ({ from: pkDay(-29), to: pkDay() }) },
];

export function pkTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleTimeString("en-PK", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit" });
}

export function pkDate(day) {
  if (!day) return "";
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export function timeAgo(value) {
  if (!value) return "";
  const s = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export function duration(seconds) {
  if (seconds == null) return "";
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  return `${m}m ${String(seconds % 60).padStart(2, "0")}s`;
}

export const DEVICE_LABEL = { phone: "Phone", tablet: "Tablet", computer: "Computer" };

/** Nice text for a page path when the title is missing. */
export function pageName(path = "", title = "") {
  const clean = path.split("?")[0];
  if (clean === "/") return "Home page";
  // A real page title, not just the shop name.
  if (title && !/^masti mall\b/i.test(title.trim())) return title;
  return clean
    .split("/")
    .filter(Boolean)
    .map((p) => p.replace(/-/g, " "))
    .join(" › ");
}
