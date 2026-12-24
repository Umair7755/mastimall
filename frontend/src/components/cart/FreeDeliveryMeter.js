"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Gift, PartyPopper, Truck } from "@/components/icons";
import { useCartReady } from "@/hooks/useStoreReady";
import { useQuote } from "@/hooks/useQuote";
import { cn } from "@/lib/cn";
import { formatPkr } from "@/lib/format";
import { useCart } from "@/store/cart";

/** Our own little toy car, side view, facing right. Wheels spin while it drives. */
function ToyCar({ driving, still }) {
  const wheel = cn(
    "[transform-box:fill-box] [transform-origin:center]",
    driving && !still && "animate-spin [animation-duration:0.45s]"
  );
  return (
    <svg viewBox="0 0 64 40" className="h-full w-full drop-shadow-[0_4px_6px_rgb(49_46_129_/_0.35)]" aria-hidden="true">
      {/* body */}
      <path d="M6 27c0-5 2.5-8 7-9l7-7.5c1.6-1.7 3.4-2.5 5.8-2.5h11.6c2.6 0 4.6 1 6.2 3l5.4 6.5 6.4 1.6c3 .8 4.6 2.8 4.6 5.6V30a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#4f46e5" />
      {/* roof shine + stripe */}
      <path d="M8 24.5h52" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" />
      {/* windows */}
      <path d="M21.5 17.5 26 12.6c.7-.7 1.5-1 2.4-1H33v5.9z" fill="#dff3ff" />
      <path d="M35.5 11.6h3c1 0 1.9.4 2.5 1.2l3.6 4.7h-9.1z" fill="#dff3ff" />
      {/* headlight + tail light */}
      <circle cx="58.6" cy="21.4" r="1.9" fill="#fde68a" />
      <rect x="5.6" y="19.6" width="2.6" height="3.6" rx="1.2" fill="#fb7185" />
      {/* exhaust pipe */}
      <rect x="2" y="28.2" width="6" height="2.4" rx="1.2" fill="#475569" />
      {/* wheels */}
      <g className={wheel}>
        <circle cx="18" cy="31" r="6.4" fill="#0f172a" />
        <circle cx="18" cy="31" r="2.6" fill="#e2e8f0" />
        <path d="M18 25.6v10.8M12.6 31h10.8" stroke="#64748b" strokeWidth="1.1" />
      </g>
      <g className={wheel}>
        <circle cx="48" cy="31" r="6.4" fill="#0f172a" />
        <circle cx="48" cy="31" r="2.6" fill="#e2e8f0" />
        <path d="M48 25.6v10.8M42.6 31h10.8" stroke="#64748b" strokeWidth="1.1" />
      </g>
    </svg>
  );
}

/** Three puffs from the exhaust: lazy while parked, quick while driving. */
function Smoke({ driving }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute bottom-[14%] left-[2%]">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className={cn("exhaust-puff absolute block rounded-full", driving ? "exhaust-puff--fast" : "exhaust-puff--idle")}
          style={{ animationDelay: `${index * (driving ? 0.18 : 0.4)}s` }}
        />
      ))}
    </span>
  );
}

/**
 * Free-delivery progress: a toy car drives along the road as the cart grows.
 * `subtotal` and `freeAt` come from the server quote, so the bar matches what checkout will charge.
 */
export function FreeDeliveryMeter({ subtotal = 0, freeAt = 0, size = "md", className }) {
  const reduce = useReducedMotion();
  const [driving, setDriving] = useState(false);
  const [seen, setSeen] = useState(subtotal);
  const [bump, setBump] = useState(null);

  // Cart total went up or down: remember by how much, to show "+Rs 500" for a moment.
  if (subtotal !== seen) {
    setSeen(subtotal);
    if (subtotal > seen) setBump({ added: subtotal - seen, key: subtotal });
    else setBump(null);
  }

  useEffect(() => {
    if (!bump) return undefined;
    const timer = window.setTimeout(() => setBump(null), 3200);
    return () => window.clearTimeout(timer);
  }, [bump]);

  if (!(freeAt > 0)) return null;

  const pct = Math.max(0, Math.min(100, (subtotal / freeAt) * 100));
  const remaining = Math.max(0, freeAt - subtotal);
  const done = remaining === 0;
  const small = size === "sm";

  let headline;
  if (done) {
    headline = (
      <>
        <span className="text-emerald-600">FREE delivery</span> unlocked on this order
      </>
    );
  } else if (subtotal <= 0) {
    headline = (
      <>
        Add <span className="text-brand">{formatPkr(freeAt)}</span> of toys and delivery is <span className="text-emerald-600">FREE</span>
      </>
    );
  } else {
    headline = (
      <>
        {bump ? "Cart updated · " : "Only "}
        <span className="text-brand">{formatPkr(remaining)}</span> {bump ? "more for" : "away from"}{" "}
        <span className="text-emerald-600">FREE delivery</span>
      </>
    );
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-line/70 bg-white",
        small ? "p-3" : "p-4 shadow-soft",
        done && "border-emerald-200 bg-[linear-gradient(120deg,#ecfdf5,#ffffff_60%)]",
        className
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            "grid shrink-0 place-items-center rounded-full",
            small ? "h-7 w-7" : "h-8 w-8",
            done ? "bg-emerald-100 text-emerald-600" : "bg-brand-soft text-brand"
          )}
        >
          {done ? <PartyPopper size={small ? 14 : 16} aria-hidden="true" /> : <Truck size={small ? 14 : 16} aria-hidden="true" />}
        </span>
        <p
          className={cn("min-w-0 flex-1 font-display font-semibold leading-snug text-ink", small ? "text-[13px]" : "text-[15px]")}
          aria-live="polite"
        >
          {headline}
        </p>
      </div>

      {/* Road. Side padding leaves room for the car at the start and the flag at the end. */}
      <div className={cn("relative", small ? "ml-8 mr-3.5 mt-3 h-10" : "ml-10 mr-4 mt-4 h-12")}>
        <div
          className={cn(
            "absolute inset-x-0 overflow-hidden rounded-full bg-[#eceaf6] ring-1 ring-inset ring-black/5",
            small ? "bottom-1.5 h-2.5" : "bottom-2 h-3"
          )}
        >
          {/* lane markings */}
          <span className="absolute inset-x-2 top-1/2 h-px -translate-y-1/2 bg-[repeating-linear-gradient(90deg,#c7c4da_0_8px,transparent_8px_16px)]" />
          <motion.span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              done
                ? "bg-[linear-gradient(90deg,#34d399,#10b981)]"
                : "bg-[linear-gradient(90deg,#6366f1,#8b5cf6_55%,#ec4899)]",
              "delivery-road",
              driving && !reduce && "delivery-road--moving"
            )}
            initial={{ width: "0%" }}
            animate={{ width: `${pct}%` }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 55, damping: 16 }}
          />
        </div>

        {/* finish flag */}
        <span
          className={cn(
            "absolute right-0 grid translate-x-1/2 place-items-center rounded-full border-2 border-white shadow-[0_4px_10px_-4px_rgb(15_23_42_/_0.45)]",
            small ? "bottom-0 h-6 w-6" : "bottom-0 h-7 w-7",
            done ? "bg-emerald-500 text-white" : "bg-sun text-ink"
          )}
          aria-hidden="true"
        >
          <Gift size={small ? 12 : 14} strokeWidth={2.4} />
        </span>

        {/* the car: its front sits at the end of the coloured part */}
        <motion.div
          className={cn("absolute -translate-x-[78%]", small ? "bottom-[0.55rem] h-[1.6rem] w-[2.6rem]" : "bottom-[0.7rem] h-[2rem] w-[3.2rem]")}
          initial={{ left: "0%" }}
          animate={{ left: `${pct}%` }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 55, damping: 16 }}
          onAnimationStart={() => setDriving(true)}
          onAnimationComplete={() => setDriving(false)}
        >
          <motion.div
            className="relative h-full w-full"
            animate={driving && !reduce ? { y: [0, -1.5, 0, -1, 0] } : { y: 0 }}
            transition={{ duration: 0.5, repeat: driving ? Infinity : 0 }}
          >
            <Smoke driving={driving} />
            <ToyCar driving={driving} still={reduce} />
          </motion.div>
          <AnimatePresence>
            {bump ? (
              <motion.span
                key={bump.key}
                initial={{ opacity: 0, y: 6, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
                className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-sun shadow-md"
              >
                +{formatPkr(bump.added)}
              </motion.span>
            ) : null}
          </AnimatePresence>
        </motion.div>
      </div>

      <div className={cn("flex justify-between text-ink-muted", small ? "mt-1 text-[11px]" : "mt-1.5 text-xs")}>
        <span>
          Cart <span className="font-semibold tabular-nums text-ink">{formatPkr(subtotal)}</span>
        </span>
        <span>
          Free delivery at <span className="font-semibold tabular-nums text-ink">{formatPkr(freeAt)}</span>
        </span>
      </div>
    </div>
  );
}

/** Meter for places without their own quote (product page): reads the cart and asks the server for prices. */
export function CartFreeDeliveryMeter({ freeAt: fallbackFreeAt = 0, size, className }) {
  const ready = useCartReady();
  const items = useCart((state) => state.items);
  const { quote } = useQuote(items);
  // While new prices load, keep showing the last amount: the car then drives from there (with "+Rs …").
  const live = !items.length ? 0 : quote ? quote.subtotal ?? 0 : null;
  const [last, setLast] = useState(null);
  if (live !== null && live !== last) setLast(live);
  const subtotal = live ?? last;
  if (!ready) return null;
  // First visit with a full cart: wait for real prices, so it is not shown as "+Rs …".
  if (subtotal === null) return <div className={cn("h-[7.5rem] animate-pulse rounded-2xl bg-white/70", className)} aria-hidden="true" />;
  const freeAt = quote?.freeShippingAt ?? fallbackFreeAt;
  return <FreeDeliveryMeter subtotal={subtotal} freeAt={freeAt} size={size} className={className} />;
}
