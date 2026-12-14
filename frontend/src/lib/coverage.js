import { getCatalogIndex } from "@/lib/data";

/**
 * Which listing pages actually have products.
 * Empty listing pages are thin content: Google rates the whole site lower for them,
 * so they are kept out of the sitemap and marked noindex until a product lands there.
 * Returns null when the catalog can't be read, and callers then treat every page as full.
 */
export async function catalogCoverage() {
  const index = await getCatalogIndex().catch(() => null);
  if (!index) return null;
  const { slugs, listingPaths } = index;

  const detailed = slugs.some((item) => Array.isArray(item.ageBands));
  const paths = new Set(listingPaths);
  const ages = new Set();
  const audiences = new Set();
  const prices = [];

  for (const item of slugs) {
    paths.add(`/${item.department}`);
    paths.add(`/${item.department}/${item.category}`);
    if (item.leaf && item.leaf !== item.category) paths.add(`/${item.department}/${item.category}/${item.leaf}`);
    for (const band of item.ageBands || []) ages.add(band);
    for (const who of item.audience || []) {
      audiences.add(who);
      if (who === "unisex") {
        audiences.add("boys");
        audiences.add("girls");
        if ((item.ageBands || []).some((band) => band === "0-1" || band === "1-3")) audiences.add("baby");
      }
    }
    if (Number.isFinite(item.price)) prices.push(item.price);
  }

  return { detailed, paths, ages, audiences, prices, total: slugs.length };
}

export function hasPath(coverage, path) {
  return !coverage || coverage.paths.has(path);
}

export function hasAge(coverage, band) {
  return !coverage || !coverage.detailed || coverage.ages.has(band);
}

export function hasAudience(coverage, audience) {
  return !coverage || !coverage.detailed || coverage.audiences.has(audience);
}

export function hasBudget(coverage, budget) {
  if (!coverage || !coverage.detailed) return true;
  return coverage.prices.some((price) => price >= (budget.min || 0) && (budget.max == null || price <= budget.max));
}

/** robots value for a listing page: indexable only when it has products. */
export function listingRobots(hasProducts) {
  return hasProducts ? undefined : { index: false, follow: true };
}
