/** Catalog constants from the website (frontend/src/lib/constants.js). Pictures are the website's /art files. */

export const AUDIENCES = [
  { slug: "baby", label: "Baby", caption: "Toys for little explorers", image: "/art/who-baby.svg", color: "#FCE7F3" },
  { slug: "boys", label: "Boys", caption: "Toys for every adventure", image: "/art/who-boys.svg", color: "#E0E7FF" },
  { slug: "girls", label: "Girls", caption: "Toys for bright dreams", image: "/art/who-girls.svg", color: "#FDE68A" },
];

export const AUDIENCE_LABELS = { baby: "Baby", boys: "Boys", girls: "Girls", unisex: "Everyone" };

export const AGE_ART = {
  "0-1": { image: "/art/age-0-1.svg", color: "#FCE7F3" },
  "1-3": { image: "/art/age-1-3.svg", color: "#FEF3C7" },
  "3-6": { image: "/art/age-3-6.svg", color: "#D1FAE5" },
  "6-12": { image: "/art/age-6-12.svg", color: "#E0E7FF" },
  "12-plus": { image: "/art/age-12-plus.svg", color: "#EDE9FE" },
};

/** Same bands the API understands as ?budget=slug. */
export const BUDGETS = [
  { slug: "under-1000", label: "Under 1,000", caption: "More fun, more play", amount: 1000, sub: "max", min: 0, max: 1000, image: "/art/budget-1000.svg", color: "#E0E7FF" },
  { slug: "under-3000", label: "Under 3,000", caption: "Toys they talk about", amount: 3000, sub: "max", min: 0, max: 3000, image: "/art/budget-2000.svg", color: "#D1FAE5" },
  { slug: "5000-plus", label: "Rs 5,000+", caption: "5,000 or more", amount: 5000, sub: "or more", min: 5000, max: null, image: "/art/budget-5000.svg", color: "#FCE7F3" },
];

const BUDGET_ALIASES = { "under-500": "under-1000", "under-2000": "under-3000", "under-5000": "5000-plus", "from-5000": "5000-plus" };

export function budgetBySlug(slug) {
  if (!slug) return null;
  const key = BUDGET_ALIASES[String(slug)] || String(slug);
  return BUDGETS.find((item) => item.slug === key) || null;
}

export const SORTS = [
  { id: "popular", label: "Popular" },
  { id: "new", label: "Newest" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
];

/** Which "find" chip groups a department home shows (website lib/finderGroups.js). */
export const DEPARTMENT_FINDER = {
  toys: ["audience", "age", "budget"],
  decor: ["category", "budget"],
};

/** Product grid columns and card width for any screen: 2 on phones, 3 on small tablets, 4 on big ones. */
export function gridLayout(width, { padding = 16, gap = 12, max = 1100 } = {}) {
  const usable = Math.min(width, max);
  const columns = usable >= 900 ? 4 : usable >= 640 ? 3 : 2;
  const cardWidth = Math.floor((usable - padding * 2 - gap * (columns - 1)) / columns);
  return { columns, cardWidth, gap, padding, contentWidth: usable };
}
