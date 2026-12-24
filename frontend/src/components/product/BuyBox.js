"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ShieldCheck, ShoppingCart, Truck, Zap } from "@/components/icons";
import { Badge } from "@/components/ui/Badge";
import { AskParentButton } from "@/components/product/AskParentButton";
import { CartFreeDeliveryMeter } from "@/components/cart/FreeDeliveryMeter";
import { NotifyForm } from "@/components/product/NotifyForm";
import { PriceTag } from "@/components/product/PriceTag";
import { ProductVideos } from "@/components/product/ProductVideos";
import { QtyStepper } from "@/components/product/QtyStepper";
import { useAddToCart } from "@/hooks/useAddToCart";
import { useCheckoutSettings } from "@/hooks/useCheckoutSettings";
import { ageLabel } from "@/lib/constants";
import { formatPkr } from "@/lib/format";
import { vibrateTap } from "@/lib/haptics";
import { productPath } from "@/lib/paths";
import { cn } from "@/lib/cn";
import { trackViewContent } from "@/lib/metaPixel";

export function BuyBox({ product }) {
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(null);
  const [buyPulseId, setBuyPulseId] = useState(0);
  const [cartPulseId, setCartPulseId] = useState(0);
  const busyRef = useRef(null);
  const addToCart = useAddToCart();
  const delivery = useCheckoutSettings();
  const href = productPath(product);
  const adult = product.ageBands?.every((band) => band === "12-plus");
  const max = Math.min(20, product.stock || 20);
  const inStock = Boolean(product.inStock);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  // Meta Pixel: once per product opened.
  useEffect(() => {
    trackViewContent(product);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  function pulseBuy({ haptic = false } = {}) {
    if (haptic) vibrateTap([22, 40, 22, 40, 28]);
    // Bump id so CSS animation always restarts (works on desktop + mobile).
    setBuyPulseId((id) => id + 1);
  }

  function pulseCart() {
    vibrateTap([12, 30, 12]);
    setCartPulseId((id) => id + 1);
  }

  // Attention shake on Buy every 3s.
  useEffect(() => {
    if (!inStock) return undefined;

    const tick = () => {
      if (document.visibilityState === "hidden" || busyRef.current) return;
      pulseBuy({ haptic: false });
    };

    const timer = window.setInterval(tick, 3000);
    const first = window.setTimeout(tick, 900);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(first);
    };
  }, [inStock]);

  function handleCart(event) {
    if (busy) return;
    setBusy("cart");
    pulseCart();
    addToCart(product, qty, event.currentTarget.closest("[data-buy-actions]"));
    window.setTimeout(() => setBusy(null), 520);
  }

  function handleBuyNow() {
    if (busy) return;
    setBusy("buy");
    pulseBuy({ haptic: true });
    // Let the shake play, then checkout — always re-enable so taps work every time.
    window.setTimeout(() => {
      addToCart(product, qty, null, { buyNow: true });
      setBusy(null);
    }, 380);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {product.ageBands?.map((band) => (
          <Badge key={band} tone="neutral">
            Ages {ageLabel(band)}
          </Badge>
        ))}
        {product.inStock ? <Badge tone="success">In stock</Badge> : <Badge tone="danger">Sold out right now</Badge>}
      </div>
      {adult ? <p className="rounded-2xl bg-sun px-4 py-3 text-ink">For ages 12 and up.</p> : null}
      <PriceTag price={product.price} salePrice={product.salePrice} currentPrice={product.currentPrice} />
      {(product.videos || []).some((item) => item?.url) ? <ProductVideos product={product} /> : null}
      {product.brand ? <p className="text-ink-muted">{product.brand}</p> : null}

      <AskParentButton product={product} href={href} />

      {product.inStock ? (
        <div data-buy-actions className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <QtyStepper qty={qty} max={max} onChange={setQty} />
            <p className="text-xs text-ink-muted sm:text-sm">Qty ready for cart or checkout</p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <motion.div whileTap={{ scale: 0.97 }} className="min-w-0">
              <button
                key={`buy-${buyPulseId}`}
                type="button"
                disabled={busy === "buy"}
                onClick={handleBuyNow}
                className={cn(
                  "inline-flex h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-brand/40 bg-brand-soft px-3 font-display font-semibold text-brand transition-[border-color,background-color,opacity] duration-150 hover:border-brand/70 hover:bg-[#e0e7ff] disabled:pointer-events-none disabled:opacity-60",
                  buyPulseId > 0 && "buy-pulse"
                )}
              >
                <span className="grid h-8 w-8 place-items-center rounded-full border border-brand/30 bg-white/70">
                  <Zap aria-hidden="true" size={16} strokeWidth={2.4} className="text-brand" />
                </span>
                <span className="flex flex-col items-start leading-tight">
                  <span className="text-[15px] font-semibold sm:text-base">Buy</span>
                  <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-brand/65">
                    Instant checkout
                  </span>
                </span>
              </button>
            </motion.div>

            <motion.div whileTap={{ scale: 0.97 }} className="min-w-0">
              <button
                key={`cart-${cartPulseId}`}
                type="button"
                disabled={busy === "cart"}
                onClick={handleCart}
                className={cn(
                  "inline-flex h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-[#f59e0b]/45 bg-[#fff7ed] px-3 font-display font-semibold text-ink transition-[border-color,background-color,opacity] duration-150 hover:border-[#f59e0b]/80 hover:bg-[#ffedd5] disabled:pointer-events-none disabled:opacity-60",
                  cartPulseId > 0 && "buy-shake"
                )}
              >
                <span className="grid h-8 w-8 place-items-center rounded-full border border-[#f59e0b]/40 bg-white/70">
                  <ShoppingCart aria-hidden="true" size={16} strokeWidth={2.4} className="text-ink" />
                </span>
                <span className="flex flex-col items-start leading-tight">
                  <span className="text-[15px] font-semibold sm:text-base">Add to cart</span>
                  <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink/55">
                    Keep shopping
                  </span>
                </span>
              </button>
            </motion.div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink-muted sm:text-xs">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck aria-hidden="true" size={14} className="text-brand" />
              Secure checkout
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck aria-hidden="true" size={14} className="text-brand" />
              COD across Pakistan
            </span>
          </div>
        </div>
      ) : (
        <NotifyForm productId={product.id} />
      )}

      <CartFreeDeliveryMeter freeAt={delivery.freeShippingAt} />

      <div className="rounded-card bg-brand-soft p-4 text-ink">
        <p>COD, JazzCash &amp; EasyPaisa. Free delivery from {formatPkr(delivery.freeShippingAt)}.</p>
        <p className="mt-1 text-sm">
          {formatPkr(delivery.nearFee)} in {delivery.nearCitiesLabel}. {formatPkr(delivery.farFee)} in other cities.
        </p>
        {product.fragile ? <p className="mt-2">This one is packed with extra care.</p> : null}
      </div>
    </div>
  );
}
