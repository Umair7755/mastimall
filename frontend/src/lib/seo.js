export function siteUrl() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return String(raw).replace(/\/$/, "");
}

export function absoluteUrl(path = "/") {
  if (!path) return siteUrl();
  if (path.startsWith("http")) return path;
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}
