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
    return [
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
