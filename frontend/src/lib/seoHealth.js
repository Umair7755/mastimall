/**
 * How ready a product page is for Google. Google skips ("Crawled – currently not indexed") pages that
 * look thin: short or copied text, no real photos. Titles, meta descriptions and photo alt text have
 * automatic fallbacks on the product page, so only what a person has to write or shoot is checked here.
 *
 * Copy of backend/src/mall/lib/seoHealth.js (the API uses it for the products list): keep both in step.
 */

export const SEO_RULES = {
  goodWords: 150, // a full description
  minWords: 60, // below this the page is thin
  minHighlights: 3,
  goodPhotos: 3,
  minTitle: 15,
};

export function wordCount(text) {
  const plain = String(text || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ");
  return plain.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** Drawn sample art from the store’s own /art folder, or a vector file: not a real product photo. */
export function isPlaceholderImage(url) {
  const value = String(url || "").toLowerCase();
  return !value || value.startsWith("/art/") || /\.svg(\?|#|$)/.test(value);
}

/** Text used to spot copied descriptions: lower case, no tags, no punctuation, single spaces. */
export function descriptionFingerprint(text) {
  return String(text || "")
    .replace(/<[^>]*>/g, " ")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * @param {{title?:string, description?:string, highlights?:string[], images?:{url?:string, alt?:string}[]}} product
 * @param {{ copiedFrom?: string }} [extra] title of another product with the same description, if any
 * @returns {{ level: "good"|"improve"|"weak", score: number, issues: {key:string, level:"improve"|"weak", text:string}[], words: number, copiedFrom: string }}
 */
export function seoHealth(product, extra = {}) {
  const issues = [];
  const words = wordCount(product?.description);
  const images = (product?.images || []).filter((image) => image?.url);
  const real = images.filter((image) => !isPlaceholderImage(image.url));
  const highlights = (product?.highlights || []).filter((line) => String(line || "").trim());
  const title = String(product?.title || "").trim();

  if (words < SEO_RULES.minWords) {
    issues.push({ key: "description", level: "weak", text: `Description is ${words} word${words === 1 ? "" : "s"}: write at least ${SEO_RULES.goodWords} (use, age, size, material, what is in the box).` });
  } else if (words < SEO_RULES.goodWords) {
    issues.push({ key: "description", level: "improve", text: `Description is ${words} words: add more, aim for ${SEO_RULES.goodWords}+.` });
  }
  if (extra.copiedFrom) {
    issues.push({ key: "copied", level: "weak", text: `Same description as “${extra.copiedFrom}”: Google ignores copied text, write this one in its own words.` });
  }
  if (!real.length) {
    issues.push({ key: "photos", level: "weak", text: images.length ? "Only drawn sample pictures: upload real photos of the product." : "No photos: upload real photos of the product." });
  } else if (real.length < SEO_RULES.goodPhotos) {
    issues.push({ key: "photos", level: "improve", text: `${real.length} real photo${real.length === 1 ? "" : "s"}: add ${SEO_RULES.goodPhotos - real.length} more (front, side, in use, box).` });
  }
  if (highlights.length < SEO_RULES.minHighlights) {
    issues.push({ key: "highlights", level: "improve", text: `${highlights.length} highlight${highlights.length === 1 ? "" : "s"}: add at least ${SEO_RULES.minHighlights} short selling points.` });
  }
  if (title.length < SEO_RULES.minTitle) {
    issues.push({ key: "title", level: "improve", text: "Title is very short: say what it is, e.g. “Remote Control Monster Truck for Kids”." });
  }

  const weak = issues.some((issue) => issue.level === "weak");
  // 100 minus 30 per weak point and 10 per point to improve; never below 0.
  const score = Math.max(0, 100 - issues.reduce((sum, issue) => sum + (issue.level === "weak" ? 30 : 10), 0));
  return { level: weak ? "weak" : issues.length ? "improve" : "good", score, issues, words, copiedFrom: extra.copiedFrom || "" };
}

/** Health of many products at once, spotting descriptions copied between them. */
export function seoHealthMany(products) {
  const idOf = (product) => String(product._id || product.id);
  // Products sharing one description (short ones are left to the length check).
  const groups = new Map();
  for (const product of products) {
    if (wordCount(product.description) < 20) continue;
    const print = descriptionFingerprint(product.description);
    groups.set(print, [...(groups.get(print) || []), product]);
  }
  const result = new Map();
  for (const product of products) {
    const group = groups.get(descriptionFingerprint(product.description)) || [];
    const other = wordCount(product.description) >= 20 ? group.find((item) => idOf(item) !== idOf(product)) : null;
    result.set(idOf(product), seoHealth(product, { copiedFrom: other ? other.title : "" }));
  }
  return result;
}
