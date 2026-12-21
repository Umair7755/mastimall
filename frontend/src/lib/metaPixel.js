// Meta (Facebook) Pixel helpers. Every call is safe: if the pixel is blocked (ad blocker,
// no internet, admin pages) nothing happens and nothing breaks.

export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "981786644698352";

const CURRENCY = "PKR";

function send(event, params, options) {
  try {
    if (options?.eventID) window.fbq("track", event, params || {}, { eventID: options.eventID });
    else window.fbq("track", event, params || {});
  } catch {
    // Never let tracking break the shop.
  }
}

// Events fired before the base code has run (e.g. on the first page load) wait here briefly.
let pending = [];
let waitTimer = null;

function waitForPixel() {
  if (waitTimer) return;
  const startedAt = Date.now();
  waitTimer = window.setInterval(() => {
    if (typeof window.fbq === "function") {
      const queued = pending;
      pending = [];
      window.clearInterval(waitTimer);
      waitTimer = null;
      queued.forEach((args) => send(...args));
    } else if (Date.now() - startedAt > 15000) {
      // Pixel never loaded (blocked or offline): drop the events quietly.
      pending = [];
      window.clearInterval(waitTimer);
      waitTimer = null;
    }
  }, 250);
}

export function trackPixel(event, params, options) {
  if (typeof window === "undefined" || !META_PIXEL_ID) return;
  if (typeof window.fbq === "function") {
    send(event, params, options);
    return;
  }
  if (pending.length < 20) pending.push([event, params, options]);
  waitForPixel();
}

function money(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** Price the shopper sees for a product (sale price when set). */
export function productPrice(product) {
  return money(product?.currentPrice ?? product?.effectivePrice ?? product?.salePrice ?? product?.price);
}

let lastView = { id: "", at: 0 };

export function trackViewContent(product) {
  if (!product?.id) return;
  // The same product twice within 2 s is one view (e.g. React re-running the effect).
  const now = Date.now();
  if (lastView.id === String(product.id) && now - lastView.at < 2000) return;
  lastView = { id: String(product.id), at: now };
  const value = productPrice(product);
  trackPixel("ViewContent", {
    content_ids: [String(product.id)],
    content_name: product.title || "",
    content_type: "product",
    contents: [{ id: String(product.id), quantity: 1, item_price: value }],
    value,
    currency: CURRENCY,
  });
}

export function trackAddToCart(product, qty = 1) {
  if (!product?.id) return;
  const price = productPrice(product);
  const quantity = Math.max(1, Number(qty) || 1);
  trackPixel("AddToCart", {
    content_ids: [String(product.id)],
    content_name: product.title || "",
    content_type: "product",
    contents: [{ id: String(product.id), quantity, item_price: price }],
    value: price * quantity,
    currency: CURRENCY,
  });
}

/** items: cart lines [{ productId, qty }]; value: cart total in rupees. */
export function trackInitiateCheckout(items, value) {
  const lines = (items || []).filter((item) => item?.productId);
  if (!lines.length) return;
  trackPixel("InitiateCheckout", {
    content_ids: lines.map((item) => String(item.productId)),
    content_type: "product",
    contents: lines.map((item) => ({ id: String(item.productId), quantity: Number(item.qty) || 1 })),
    num_items: lines.reduce((sum, item) => sum + (Number(item.qty) || 1), 0),
    value: money(value),
    currency: CURRENCY,
  });
}

/** order: the placed order from the API ({ orderNumber, total, items: [{ productId, qty, unitPrice }] }). */
export function trackPurchase(order) {
  if (!order?.orderNumber) return;
  const lines = (order.items || []).filter((item) => item?.productId);
  trackPixel(
    "Purchase",
    {
      content_ids: lines.map((item) => String(item.productId)),
      content_type: "product",
      contents: lines.map((item) => ({
        id: String(item.productId),
        quantity: Number(item.qty) || 1,
        item_price: money(item.unitPrice),
      })),
      num_items: lines.reduce((sum, item) => sum + (Number(item.qty) || 1), 0),
      value: money(order.total),
      currency: CURRENCY,
    },
    // Same id for the same order, so Meta never counts one order twice.
    { eventID: `order-${order.orderNumber}` }
  );
}

export function trackSearch(query) {
  const text = String(query || "").trim();
  if (!text) return;
  trackPixel("Search", { search_string: text.slice(0, 100) });
}
