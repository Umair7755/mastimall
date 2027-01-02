import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** "Our story" photo, picked up at build time. See src/components/about/StoryVisual.js. */
const storyPhoto = ["jpg", "jpeg", "png", "webp"]
  .map((type) => `/brand/our-story.${type}`)
  .find((path) => existsSync(fileURLToPath(new URL(`./public${path}`, import.meta.url))));

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: { OUR_STORY_PHOTO: storyPhoto || "" },
  cacheComponents: true,
  // Crawlers that get <title>, canonical and robots tags inside <head> instead of streamed into <body>.
  // Next's default list (copied from next/dist/shared/lib/router/utils/html-bots.js) leaves out Googlebot,
  // so Google found the canonical in <body>, ignored it, and reported hundreds of filter URLs as
  // "Duplicate without user-selected canonical". Googlebot is added at the end.
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|Googlebot/i,
  // No "N" button on localhost: it sat on top of the footer. Errors still show while developing.
  devIndicators: false,
  // Avoid aggressive background refetch loops during local/admin work
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Each in-memory page cache may hold this much (the default is 50 MB). The server has 512 MB in all, and robots
  // trying endless new addresses filled the caches until it ran out of memory. Measured: 520 MB before, about 350 MB and level with this and the 256 MB heap limit in "npm start".
  poweredByHeader: false,
  cacheMaxMemorySize: 8 * 1024 * 1024,
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  // Tank Blast was replaced by Masti Run: old links and search results land on the new game.
  async redirects() {
    return [{ source: "/play/tank", destination: "/play/run", permanent: true }];
  },
  async rewrites() {
    const api = process.env.API_URL || "http://127.0.0.1:4000/api";
    return [{ source: "/api/:path*", destination: `${api}/:path*` }];
  },
  async headers() {
    const keepADay = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
      // Banners and logos: without this, every visit asked for each of them again.
      { source: "/:folder(banners|brand|posters|trust)/:file*", headers: keepADay },
      {
        source: "/robots.txt",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
