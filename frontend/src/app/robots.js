import { siteUrl } from "@/lib/seo";

/** Public store pages are crawlable; only private/checkout paths are blocked. */
export default function robots() {
  const site = String(siteUrl() || "https://www.mastimall.pk").replace(/\/$/, "");
  const privatePaths = ["/cart", "/checkout", "/account", "/wishlist", "/admin", "/api/"];

  return {
    rules: [
      {
        userAgent: "*",
        disallow: privatePaths,
      },
      {
        userAgent: "Googlebot",
        disallow: privatePaths,
      },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
