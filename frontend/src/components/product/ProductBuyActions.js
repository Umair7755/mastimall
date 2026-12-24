"use client";

import { motion } from "motion/react";
import { ShoppingCart, Zap } from "@/components/icons";
import { useAddToCart } from "@/hooks/useAddToCart";
import { cn } from "@/lib/cn";

const baseBtn =
  "inline-flex w-full cursor-pointer items-center justify-center rounded-2xl border font-display font-semibold transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

/**
 * Shared Buy + Cart actions for product cards / rails.
 * Plain buttons avoid shared Button variant border overrides.
 */
export function ProductBuyActions({ product, flyNode = null, size = "md", className }) {
  const addToCart = useAddToCart();
  const compact = size === "sm";
  const icon = compact ? 13 : 14;
  const sizing = compact ? "min-h-10 gap-1.5 px-2 text-[11px]" : "min-h-11 gap-2 px-2.5 text-[13px]";

  if (!product?.inStock) return null;

  return (
    <div className={cn("grid grid-cols-2", compact ? "gap-1.5" : "gap-2", className)}>
      <motion.div whileTap={{ scale: 0.96 }} className="min-w-0">
        <button
          type="button"
          aria-label="Buy"
          className={cn(
            baseBtn,
            sizing,
            "border-brand/40 bg-brand-soft text-brand hover:border-brand/70 hover:bg-[#e0e7ff]"
          )}
          onClick={() => addToCart(product, 1, null, { buyNow: true })}
        >
          <Zap aria-hidden="true" size={icon} strokeWidth={2.4} className="shrink-0 text-brand" />
          Buy
        </button>
      </motion.div>

      <motion.div whileTap={{ scale: 0.96 }} className="min-w-0">
        <button
          type="button"
          aria-label="Add to cart"
          className={cn(
            baseBtn,
            sizing,
            "border-[#f59e0b]/45 bg-[#fff7ed] text-ink hover:border-[#f59e0b]/80 hover:bg-[#ffedd5]"
          )}
          onClick={() => addToCart(product, 1, flyNode)}
        >
          <ShoppingCart aria-hidden="true" size={icon} strokeWidth={2.4} className="shrink-0 text-ink" />
          Cart
        </button>
      </motion.div>
    </div>
  );
}
