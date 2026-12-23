import { getDepartments, getProductSlugs } from "@/lib/data";
import { AGE_BANDS, AUDIENCES, BUDGETS } from "@/lib/constants";
import { catalogCoverage, hasAge, hasAudience, hasBudget, hasPath } from "@/lib/coverage";
import { absoluteUrl, siteUrl } from "@/lib/seo";

/**
 * Next.js writes sitemap URLs into the XML as they are, without escaping. A bare "&" (for example in an
 * image link like ?v=1&width=1000) makes the whole file invalid, and Google then reads none of it.
 */
function xmlSafe(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Only pages with products go in: empty listings are thin content and pull the whole site down. */
export default async function sitemap() {
  const site = siteUrl();
  const [departments, slugs, coverage] = await Promise.all([
    getDepartments().catch(() => []),
    getProductSlugs().catch(() => []),
    catalogCoverage(),
  ]);
  const urls = [
    { url: `${site}/`, changeFrequency: "daily", priority: 1 },
    { url: `${site}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${site}/reviews`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${site}/play`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${site}/play/tank`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${site}/play/plane`, changeFrequency: "monthly", priority: 0.3 },
  ];
  for (const item of AUDIENCES) {
    if (hasAudience(coverage, item.slug)) urls.push({ url: `${site}/for/${item.slug}`, changeFrequency: "daily", priority: 0.6 });
  }
  for (const item of AGE_BANDS) {
    if (hasAge(coverage, item.slug)) urls.push({ url: `${site}/age/${item.slug}`, changeFrequency: "daily", priority: 0.6 });
  }
  for (const item of BUDGETS) {
    if (hasBudget(coverage, item)) urls.push({ url: `${site}/budget/${item.slug}`, changeFrequency: "daily", priority: 0.5 });
  }
  for (const department of departments) {
    const departmentPath = `/${department.slug}`;
    if (!hasPath(coverage, departmentPath)) continue;
    urls.push({ url: `${site}${departmentPath}`, changeFrequency: "daily", priority: 0.8 });
    for (const category of department.categories || []) {
      const categoryPath = `${departmentPath}/${category.slug}`;
      if (!hasPath(coverage, categoryPath)) continue;
      urls.push({ url: `${site}${categoryPath}`, changeFrequency: "daily", priority: 0.7 });
      for (const child of category.children || []) {
        const childPath = `${categoryPath}/${child.slug}`;
        if (!hasPath(coverage, childPath)) continue;
        urls.push({ url: `${site}${childPath}`, changeFrequency: "daily", priority: 0.7 });
      }
    }
  }
  for (const item of slugs) {
    urls.push({
      url: `${site}/${item.department}/${item.category}/${item.slug}`,
      ...(item.updatedAt ? { lastModified: item.updatedAt } : {}),
      ...(item.images?.length ? { images: item.images.map((url) => absoluteUrl(url)) } : {}),
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }
  return urls.map((entry) => ({
    ...entry,
    url: xmlSafe(entry.url),
    ...(entry.images ? { images: entry.images.map(xmlSafe) } : {}),
  }));
}
