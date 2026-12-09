"use client";

import { CartCheckoutFooter, CartContents } from "@/components/cart/CartContents";
import { Drawer } from "@/components/ui/Drawer";
import { useCartReady } from "@/hooks/useStoreReady";
import { useCart } from "@/store/cart";

export function CartDrawer({ shopHref = "/" }) {
  const open = useCart((state) => state.drawerOpen);
  const closeDrawer = useCart((state) => state.closeDrawer);
  const ready = useCartReady();
  const itemCount = useCart((state) => state.items.length);
  const hasItems = ready && itemCount > 0;

  return (
    <Drawer
      open={open}
      onClose={closeDrawer}
      title="Your cart"
      footer={hasItems ? <CartCheckoutFooter shopHref={shopHref} onKeep={closeDrawer} /> : null}
    >
      <CartContents shopHref={shopHref} onKeep={closeDrawer} hideFooter={hasItems} />
    </Drawer>
  );
}
