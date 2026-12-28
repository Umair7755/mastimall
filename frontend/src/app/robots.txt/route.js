/**
 * Crawl rules.
 * - Private pages (cart/checkout/account/wishlist/admin) use meta robots noindex, so they stay crawlable
 *   for Google to read that tag.
 * - /search and every filter/sort combination are blocked: the filter links made thousands of URL
 *   combinations (Search Console "Excluded by noindex" jumped 21 → 1,861, all /search?isNew=1&age=…).
 *   Each filter is listed as ?key= and &key= so "age=" does not also match "page=" (pagination stays crawlable).
 * - One group for every crawler: a separate "User-agent: Googlebot" group would make Google ignore these rules.
 * Google caches robots.txt for up to 24h.
 */
const FILTER_KEYS = [
  "sort",
  "age",
  "audience",
  "onSale",
  "inStock",
  "isNew",
  "minPrice",
  "maxPrice",
  "budget",
  "brand",
  "tag",
  "department",
  "category",
  "featured",
  "q",
];

const BODY = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /search",
  ...FILTER_KEYS.flatMap((key) => [`Disallow: /*?${key}=`, `Disallow: /*&${key}=`]),
  "",
  "Sitemap: https://www.mastimall.pk/sitemap.xml",
  "",
].join("\n");

export function GET() {
  return new Response(BODY, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
