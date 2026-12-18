"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { signalBlacklisted } from "@/components/access/AccessGate";
import { apiFetch, isBlacklistedError } from "@/lib/browser";
import { readDraft } from "@/lib/draft";
import { useCart } from "@/store/cart";
import { VisitorTracker } from "@/components/analytics/VisitorTracker";

function handleAccessError(err) {
  if (isBlacklistedError(err)) signalBlacklisted(err.message);
}

/** Fired by the checkout form once a full phone number is typed, so the cart keeps it even if they leave. */
export const CHECKOUT_CONTACT_EVENT = "mastimall:checkout-contact";

function syncCart(items, stage) {
  const draft = readDraft() || {};
  return apiFetch("/cart/sync", {
    method: "POST",
    keepalive: true,
    body: JSON.stringify({
      items: (items || []).map((item) => ({
        productId: item.productId,
        title: item.title,
        slug: item.slug,
        href: item.href,
        image: item.image,
        qty: item.qty,
      })),
      contact: {
        name: draft.name || "",
        phone: draft.phone || "",
        email: draft.email || "",
        city: draft.city || "",
      },
      ...(stage ? { stage } : {}),
    }),
  }).catch(handleAccessError);
}

/**
 * Storefront-only: unique daily visit beacon + debounced cart sync for abandoned carts.
 */
export function StoreAnalytics() {
  const pathname = usePathname();
  const items = useCart((state) => state.items);
  const visitSent = useRef(false);
  const timer = useRef(null);
  const [cartReady, setCartReady] = useState(false);

  useEffect(() => {
    if (useCart.persist.hasHydrated()) {
      setCartReady(true);
      return undefined;
    }
    return useCart.persist.onFinishHydration(() => setCartReady(true));
  }, []);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return undefined;
    if (visitSent.current) return undefined;
    visitSent.current = true;

    apiFetch("/analytics/visit", {
      method: "POST",
      body: JSON.stringify({ path: pathname }),
    }).catch(handleAccessError);

    return undefined;
  }, [pathname]);

  useEffect(() => {
    if (!cartReady || !pathname || pathname.startsWith("/admin")) return undefined;

    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => syncCart(items), 1000);

    return () => window.clearTimeout(timer.current);
  }, [cartReady, items, pathname]);

  useEffect(() => {
    if (!cartReady) return undefined;
    const onContact = () => syncCart(useCart.getState().items, "checkout");
    window.addEventListener(CHECKOUT_CONTACT_EVENT, onContact);
    return () => window.removeEventListener(CHECKOUT_CONTACT_EVENT, onContact);
  }, [cartReady]);

  return (
    <Suspense fallback={null}>
      <VisitorTracker />
    </Suspense>
  );
}
