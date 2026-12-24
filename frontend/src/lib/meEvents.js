/** Tells the header (and anything else listening) that the signed-in customer changed, e.g. a new photo. */
export const ME_UPDATED_EVENT = "mastimall:me-updated";

export function announceMe(customer) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(ME_UPDATED_EVENT, { detail: customer || null }));
}
