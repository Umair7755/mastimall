const CANONICAL_SITE = "https://www.mastimall.pk";

/** Public site origin. Always prefer www in production. */
export function siteUrl() {
  const raw = String(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  if (raw === "https://mastimall.pk" || raw === "http://mastimall.pk") return CANONICAL_SITE;
  if (/^https?:\/\/(www\.)?mastimall\.pk$/i.test(raw)) return CANONICAL_SITE;
  return raw;
}

function clip(text, max) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).trim()}…`;
}

/** Search-friendly product title: shoppers in Pakistan search "<product> price in Pakistan". */
export function productSeoTitle(product) {
  if (product.seo?.title) return product.seo.title;
  const title = String(product.title || "").trim();
  return /pakistan/i.test(title) ? title : `${title} Price in Pakistan`;
}

/** Meta description: admin text if set, otherwise built from title, price and the product's own copy. */
export function productSeoDescription(product) {
  if (product.seo?.description) return clip(product.seo.description, 160);
  const price = Number(product.currentPrice) > 0 ? ` for Rs ${Number(product.currentPrice).toLocaleString("en-PK")}` : "";
  const lead = `Buy ${product.title} online in Pakistan${price}.`;
  const tail = "Cash on delivery across Pakistan.";
  const room = 160 - lead.length - tail.length - 2;
  const body = room > 30 ? clip(product.highlights?.[0] || product.description || "", room) : "";
  return clip([lead, body, tail].filter(Boolean).join(" "), 160);
}

export function absoluteUrl(path = "/") {
  if (!path) return siteUrl();
  if (path.startsWith("http")) return path;
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}
