"use client";

import { useRouter } from "next/navigation";
import { useCart } from "@/store/cart";
import { useFly } from "@/components/cart/FlyToCart";
import { trackAddToCart } from "@/lib/metaPixel";

/** Add a toy, fly its picture to the cart, then open the drawer or show a toast.
 *  Pass `{ buyNow: true }` to skip the drawer and go straight to checkout. */
export function useAddToCart() {
  const router = useRouter();
  const addItem = useCart((state) => state.addItem);
  const openDrawer = useCart((state) => state.openDrawer);
  const closeDrawer = useCart((state) => state.closeDrawer);
  const notify = useCart((state) => state.notify);
  const fly = useFly();

  return function addToCart(product, qty = 1, node, options = {}) {
    if (!product?.inStock) return;
    addItem(product, qty);
    trackAddToCart(product, qty);

    if (options.buyNow) {
      closeDrawer();
      router.push("/checkout");
      return;
    }

    fly(node);
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    if (wide) openDrawer();
    else notify("Added to cart");
  };
}
