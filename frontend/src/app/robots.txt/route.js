/**
 * Intentionally permissive.
 * Private pages (cart/checkout/account/wishlist/admin) already use meta robots noindex.
 * Google caches robots.txt ~24h; Live Test uses that cache, not the browser file.
 */
const BODY = `User-agent: *
Allow: /

User-agent: Googlebot
Allow: /

Sitemap: https://www.mastimall.pk/sitemap.xml
`;

export function GET() {
  return new Response(BODY, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
