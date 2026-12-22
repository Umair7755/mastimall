export function formatPkr(value) {
  const amount = Math.round(Number(value) || 0);
  return `Rs ${amount.toLocaleString("en-PK")}`;
}

export function discountPercent(product) {
  const price = Number(product?.price) || 0;
  const current = Number(product?.currentPrice ?? product?.price) || 0;
  if (!price || current >= price) return 0;
  return Math.round(((price - current) / price) * 100);
}

export function ageLabel(band) {
  if (band === "12-plus") return "12+ yrs";
  return `${String(band).replace("-", "–")} yrs`;
}

export const AGE_BANDS = [
  { id: "0-1", label: "0–1", hint: "Baby", emoji: "🍼" },
  { id: "1-3", label: "1–3", hint: "Toddler", emoji: "🧸" },
  { id: "3-6", label: "3–6", hint: "Little ones", emoji: "🎨" },
  { id: "6-12", label: "6–12", hint: "Big kids", emoji: "🚀" },
  { id: "12-plus", label: "12+", hint: "Teens", emoji: "🎮" },
];

/** Website link (e.g. a banner's "/toys/cars") to an app screen. */
export function appHrefFromSite(href) {
  const value = String(href || "");
  if (!value.startsWith("/")) return "/products";
  const [path, search = ""] = value.split("#")[0].split("?");
  const parts = path.split("/").filter(Boolean).map((part) => decodeURIComponent(part));
  const params = new URLSearchParams(search);
  if (!parts.length) return "/";
  const [first, second] = parts;
  const PAGES = { about: "about", privacy: "privacy", terms: "terms", returns: "returns", shipping: "shipping", "delivery-terms": "shipping" };
  if (PAGES[first]) return `/pages/${PAGES[first]}`;
  if (first === "play") return second ? `/play/${second}` : "/play";
  if (first === "reviews") return "/reviews";
  if (first === "wishlist") return "/wishlist";
  if (first === "cart") return "/(tabs)/cart";
  if (first === "account") return "/(tabs)/account";
  if (first === "track" || first === "checkout") return `/${first}${search ? `?${search}` : ""}`;
  if (first === "order" && second) return `/order/${second}`;
  if (first === "search" || first === "sales") {
    if (first === "sales") params.set("onSale", "1");
    return `/products?${params.toString()}`;
  }
  if (first === "for" && second) {
    params.set("audience", second);
    params.set("excludeAdult", "1");
    return `/products?${params.toString()}`;
  }
  if (first === "age" && second) {
    params.set("age", second);
    if (second !== "12-plus") params.set("excludeAdult", "1");
    return `/products?${params.toString()}`;
  }
  if (first === "budget" && second) {
    params.set("budget", second);
    return `/products?${params.toString()}`;
  }
  if (parts.length >= 3) return `/product/${parts[2]}`;
  if (parts.length === 2) {
    params.set("department", first);
    params.set("category", second);
    return `/products?${params.toString()}`;
  }
  return `/department/${first}`;
}
