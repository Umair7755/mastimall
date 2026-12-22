import { useEffect, useRef } from "react";
import { productImage } from "../lib/api";
import { authed } from "../lib/storeQueries";
import { useSession } from "../lib/session";
import { useWishlist } from "../store/wishlist";

function saved(product) {
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    image: productImage(product),
    price: product.price,
    currentPrice: product.currentPrice ?? product.price,
    inStock: product.inStock,
  };
}

/**
 * Keeps the phone's wishlist and the account's wishlist (same one the website shows) in step while signed in.
 * Guests keep the local list only. Renders nothing.
 */
export function WishlistSync() {
  const { token } = useSession();
  const quiet = useRef(false);

  // Signing in: merge both lists.
  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const data = await authed("/wishlist", token);
        if (cancelled) return;
        const server = data.items || [];
        const serverIds = new Set(server.map((item) => item.id));
        const local = useWishlist.getState().items;
        const localIds = new Set(local.map((item) => item.id));
        const missingHere = server.filter((item) => !localIds.has(item.id)).map(saved);
        if (missingHere.length) {
          quiet.current = true;
          useWishlist.setState({ items: [...local, ...missingHere].slice(0, 100) });
          quiet.current = false;
        }
        await Promise.all(
          local
            .filter((item) => !serverIds.has(item.id))
            .map((item) => authed("/wishlist", token, { method: "POST", body: JSON.stringify({ productId: item.id, action: "add" }) }).catch(() => null))
        );
      } catch {
        // Offline or the session ended: the local list still works.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Hearts tapped while signed in: send each add/remove.
  useEffect(() => {
    if (!token) return undefined;
    return useWishlist.subscribe((state, previous) => {
      if (quiet.current || state.items === previous.items) return;
      const before = new Set(previous.items.map((item) => item.id));
      const after = new Set(state.items.map((item) => item.id));
      after.forEach((id) => {
        if (!before.has(id)) authed("/wishlist", token, { method: "POST", body: JSON.stringify({ productId: id, action: "add" }) }).catch(() => null);
      });
      before.forEach((id) => {
        if (!after.has(id)) authed("/wishlist", token, { method: "POST", body: JSON.stringify({ productId: id, action: "remove" }) }).catch(() => null);
      });
    });
  }, [token]);

  return null;
}
