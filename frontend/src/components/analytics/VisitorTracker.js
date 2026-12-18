"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useCart } from "@/store/cart";

/** Fired by the checkout form once a full phone number is typed (same name as in StoreAnalytics). */
const CHECKOUT_CONTACT_EVENT = "mastimall:checkout-contact";

const queue = [];
let timer = null;
let firstSent = false;

function flush() {
  window.clearTimeout(timer);
  timer = null;
  if (!queue.length) return;
  const events = queue.splice(0, 25);
  fetch("/api/analytics/events", {
    method: "POST",
    keepalive: true,
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ events }),
  }).catch(() => {});
  if (queue.length) flush();
}

function track(event) {
  const row = { ...event, t: Date.now() };
  // Where this visit came from travels with the first event of the page load.
  if (!firstSent) {
    firstSent = true;
    row.landing = window.location.pathname + window.location.search;
    row.referrer = document.referrer || "";
  }
  queue.push(row);
  if (!timer) timer = window.setTimeout(flush, 4000);
}

function cleanTitle(title) {
  return String(title || "")
    .replace(/\s*[|–-]\s*Masti Mall.*$/i, "")
    .trim()
    .slice(0, 200);
}

/**
 * Visitor history for the admin Visitors page: every page (with products and searches worked out on
 * the server), cart adds and removes, and the checkout phone step. Sent in small batches.
 */
export function VisitorTracker() {
  const pathname = usePathname() || "/";
  const search = useSearchParams()?.toString() || "";
  const path = search ? `${pathname}?${search}` : pathname;
  const lastPath = useRef("");

  // Pages
  useEffect(() => {
    if (pathname.startsWith("/admin") || lastPath.current === path) return undefined;
    lastPath.current = path;
    // Give the new page a moment to set its title.
    const wait = window.setTimeout(() => track({ type: "page", path, title: cleanTitle(document.title) }), 700);
    return () => window.clearTimeout(wait);
  }, [path, pathname]);

  // Send what is waiting when the tab is hidden or closed.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  // Cart adds and removes (after the saved cart has loaded, so loading it is not counted).
  useEffect(() => {
    let unsubscribe = () => {};
    const start = () => {
      unsubscribe = useCart.subscribe((state, prev) => {
        if (state.items === prev.items) return;
        const where = window.location.pathname;
        // Cart emptied after placing an order is not a "remove".
        if (!state.items.length && (where.startsWith("/checkout") || where.startsWith("/order"))) return;
        const before = new Map(prev.items.map((i) => [i.productId, i]));
        const after = new Map(state.items.map((i) => [i.productId, i]));
        for (const [id, item] of after) {
          const was = before.get(id)?.qty || 0;
          if (item.qty > was) track({ type: "add_cart", path: where, productId: id, title: item.title, qty: item.qty - was });
          else if (item.qty < was) track({ type: "remove_cart", path: where, productId: id, title: item.title, qty: was - item.qty });
        }
        for (const [id, item] of before) {
          if (!after.has(id)) track({ type: "remove_cart", path: where, productId: id, title: item.title, qty: item.qty });
        }
      });
    };
    if (useCart.persist.hasHydrated()) start();
    const offHydrate = useCart.persist.onFinishHydration(() => {
      unsubscribe();
      start();
    });
    return () => {
      offHydrate();
      unsubscribe();
    };
  }, []);

  // Typed a phone number on checkout.
  useEffect(() => {
    const onContact = () => track({ type: "checkout_phone", path: window.location.pathname });
    window.addEventListener(CHECKOUT_CONTACT_EVENT, onContact);
    return () => window.removeEventListener(CHECKOUT_CONTACT_EVENT, onContact);
  }, []);

  return null;
}
