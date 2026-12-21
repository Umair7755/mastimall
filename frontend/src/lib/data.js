import { cacheLife, cacheTag } from "next/cache";
import { apiGet } from "@/lib/api.js";
import { FALLBACK_HOME } from "@/lib/constants";

export async function getHome() {
  "use cache";
  cacheLife("minutes");
  cacheTag("home");
  const data = await apiGet("/settings/home");
  if (!data?.sections) throw new Error("Home settings are missing.");
  return data;
}

export async function getSaleBanner() {
  "use cache";
  cacheLife("minutes");
  cacheTag("home");
  try {
    const data = await apiGet("/settings/banner");
    return data?.banner || null;
  } catch {
    return null;
  }
}

/** Home page banner slider (Admin → Home banners). */
export async function getHeroSlides() {
  "use cache";
  cacheLife("minutes");
  cacheTag("home");
  try {
    const data = await apiGet("/settings/hero");
    return data?.slides || [];
  } catch {
    return [];
  }
}

export async function getDepartments() {
  "use cache";
  cacheLife("minutes");
  cacheTag("departments");
  const data = await apiGet("/departments?withCategories=1");
  return data?.departments || [];
}

export async function getDepartment(slug) {
  "use cache";
  cacheLife("minutes");
  cacheTag("departments");
  return apiGet(`/departments/${slug}`);
}

export async function getCategory(department, slug) {
  "use cache";
  cacheLife("minutes");
  cacheTag("departments");
  return apiGet(`/categories/${department}/${slug}`);
}

export async function getProducts(queryString) {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");
  return apiGet(`/products?${queryString}`);
}

export async function getProduct(slug) {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");
  cacheTag(`product:${slug}`);
  return apiGet(`/products/${slug}`);
}

/** Every product's path, plus listing pages filled by smart rules or "also show in" categories. */
export async function getCatalogIndex() {
  "use cache";
  cacheLife("hours");
  cacheTag("products", "departments");
  const data = await apiGet("/products/slugs");
  return { slugs: data?.slugs || [], listingPaths: data?.listingPaths || [] };
}

export async function getProductSlugs() {
  return (await getCatalogIndex()).slugs;
}

export async function loadShell() {
  try {
    const [home, departments] = await Promise.all([getHome(), getDepartments()]);
    return { home, departments };
  } catch {
    return { home: FALLBACK_HOME, departments: [] };
  }
}

/** Order lookup is private and always read live. */
export async function getOrder(orderNumber, phone) {
  const data = await apiGet(`/orders/${encodeURIComponent(orderNumber)}?phone=${encodeURIComponent(phone)}`);
  // A delivered order also tells the customer about the 10% reward it earned for their next order.
  return data?.order ? { ...data.order, reward: data.reward || null } : null;
}

const REVIEWS_PAGE_SIZE = 12;
/** Fallback limits: enough for this catalog, bounded so one cache fill never fans out too far. */
const FALLBACK_CATALOG_PAGES = 6; // up to 6 x 48 products
const FALLBACK_PRODUCTS = 30;
const FALLBACK_REVIEWS = 60;

/** Same shape as GET /reviews, built from endpoints older API builds already have. */
async function storeReviewsFromProducts() {
  const first = await apiGet("/products?limit=48&page=1");
  if (!first) throw new Error("Products are not available.");
  const pageCount = Math.min(FALLBACK_CATALOG_PAGES, Number(first.pages) || 1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
      apiGet(`/products?limit=48&page=${index + 2}`).catch(() => null)
    )
  );
  const seen = new Set();
  const rated = [first, ...rest]
    .flatMap((data) => data?.items || [])
    .filter((product) => {
      if (!product?.slug || !(Number(product.ratingCount) > 0) || seen.has(product.slug)) return false;
      if (product.status && product.status !== "active") return false;
      seen.add(product.slug);
      return true;
    })
    .sort((a, b) => b.ratingCount - a.ratingCount)
    .slice(0, FALLBACK_PRODUCTS);

  const lists = await Promise.all(
    rated.map(async (product) => {
      const data = await apiGet(`/products/${encodeURIComponent(product.slug)}/reviews`).catch(() => null);
      const pathCategory = product.pathCategory || product.categoryParent || product.category;
      const card = {
        title: product.title,
        slug: product.slug,
        image: product.images?.[0]?.url || "",
        department: { slug: product.department?.slug || "" },
        pathCategory: { slug: pathCategory?.slug || "" },
      };
      return (data?.reviews || []).map((review) => ({ ...review, product: card }));
    })
  );
  const reviews = lists
    .flat()
    .filter((review) => review?.id && Number(review.rating) > 0)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: reviews.filter((review) => Math.round(review.rating) === stars).length,
  }));
  const sum = reviews.reduce((total, review) => total + Number(review.rating), 0);
  return {
    summary: {
      average: reviews.length ? Math.round((sum / reviews.length) * 10) / 10 : 0,
      count: reviews.length,
      breakdown,
    },
    page: 1,
    // Everything gathered is on this one page, so "Load more" never calls the missing endpoint.
    pages: 1,
    items: reviews.slice(0, FALLBACK_REVIEWS),
  };
}

/**
 * Cached part of the /reviews data. Throws when no source answers: "use cache" does not store
 * an entry whose function failed, so the next request asks the API again.
 */
async function loadStoreReviews() {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");
  try {
    const data = await apiGet(`/reviews?page=1&limit=${REVIEWS_PAGE_SIZE}`);
    if (data?.summary && Array.isArray(data.items)) return data;
  } catch {
    // Fall through to the per-product endpoints.
  }
  // Older API builds have no GET /reviews (404 -> null).
  return storeReviewsFromProducts();
}

/**
 * /reviews page: store-wide rating plus the newest reviews. Refreshed when reviews change ("products").
 * Returns null only when the API cannot be reached at all.
 */
export async function getStoreReviews() {
  try {
    return await loadStoreReviews();
  } catch {
    return null;
  }
}
