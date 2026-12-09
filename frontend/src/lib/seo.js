const CANONICAL_SITE = "https://www.mastimall.pk";

/** Public site origin. Always prefer www in production. */
export function siteUrl() {
  const raw = String(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  if (raw === "https://mastimall.pk" || raw === "http://mastimall.pk") return CANONICAL_SITE;
  if (/^https?:\/\/(www\.)?mastimall\.pk$/i.test(raw)) return CANONICAL_SITE;
  return raw;
}

export function absoluteUrl(path = "/") {
  if (!path) return siteUrl();
  if (path.startsWith("http")) return path;
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}
