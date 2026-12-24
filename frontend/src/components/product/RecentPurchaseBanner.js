"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BadgeCheck } from "@/components/icons";

const BUYERS = [
  { name: "Ayesha", city: "Lahore" },
  { name: "Hassan", city: "Karachi" },
  { name: "Fatima", city: "Islamabad" },
  { name: "Omar", city: "Rawalpindi" },
  { name: "Sana", city: "Faisalabad" },
  { name: "Bilal", city: "Multan" },
  { name: "Zara", city: "Peshawar" },
  { name: "Usman", city: "Hyderabad" },
  { name: "Hira", city: "Sialkot" },
  { name: "Ali", city: "Gujranwala" },
  { name: "Mahnoor", city: "Lahore" },
  { name: "Hamza", city: "Karachi" },
  { name: "Iqra", city: "Gujrat" },
  { name: "Saad", city: "Bahawalpur" },
  { name: "Maryam", city: "Islamabad" },
  { name: "Zain", city: "Sargodha" },
  { name: "Areeba", city: "Rawalpindi" },
  { name: "Fahad", city: "Quetta" },
  { name: "Noor", city: "Abbottabad" },
  { name: "Talha", city: "Sukkur" },
  { name: "Rabia", city: "Faisalabad" },
  { name: "Asad", city: "Mardan" },
  { name: "Kinza", city: "Sahiwal" },
  { name: "Waqas", city: "Okara" },
  { name: "Amna", city: "Multan" },
  { name: "Haris", city: "Lahore" },
  { name: "Laiba", city: "Karachi" },
  { name: "Danish", city: "Jhelum" },
  { name: "Mehwish", city: "Hyderabad" },
  { name: "Shahzaib", city: "Rahim Yar Khan" },
  { name: "Aleena", city: "Islamabad" },
  { name: "Imran", city: "Sheikhupura" },
  { name: "Saba", city: "Kasur" },
  { name: "Junaid", city: "Peshawar" },
  { name: "Anaya", city: "Gujranwala" },
  { name: "Faisal", city: "Dera Ghazi Khan" },
  { name: "Momina", city: "Sialkot" },
  { name: "Adeel", city: "Larkana" },
  { name: "Huma", city: "Rawalpindi" },
  { name: "Arslan", city: "Lahore" },
  { name: "Javeria", city: "Karachi" },
  { name: "Kashif", city: "Wah Cantt" },
  { name: "Sidra", city: "Mirpur" },
  { name: "Owais", city: "Chakwal" },
  { name: "Nimra", city: "Faisalabad" },
  { name: "Raza", city: "Muzaffarabad" },
  { name: "Aiman", city: "Islamabad" },
  { name: "Shoaib", city: "Multan" },
  { name: "Bushra", city: "Nawabshah" },
  { name: "Ahmed", city: "Lahore" },
  { name: "Khadija", city: "Karachi" },
  { name: "Umer", city: "Sargodha" },
  { name: "Tooba", city: "Gujrat" },
  { name: "Salman", city: "Bahawalpur" },
  { name: "Eman", city: "Rawalpindi" },
  { name: "Rizwan", city: "Hyderabad" },
  { name: "Minahil", city: "Peshawar" },
  { name: "Noman", city: "Sialkot" },
  { name: "Alishba", city: "Islamabad" },
  { name: "Daniyal", city: "Quetta" },
];

const AVATAR_COLORS = ["bg-brand", "bg-[#f97316]", "bg-[#10b981]", "bg-[#ec4899]", "bg-[#0ea5e9]", "bg-[#8b5cf6]"];

/** Stable pseudo-random order per product, so each product shows a different mix of buyers. */
function shuffledOrder(seedText) {
  let seed = 0;
  for (const ch of String(seedText)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const order = BUYERS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Compact social-proof toast that floats in while you browse a product. */
export function RecentPurchaseBanner({ productTitle = "this toy" }) {
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const order = useMemo(() => shuffledOrder(productTitle), [productTitle]);

  useEffect(() => {
    if (reduce) return undefined;
    let showTimer;
    let hideTimer;
    let current = 0;

    function cycle() {
      setStep(current);
      setVisible(true);
      hideTimer = window.setTimeout(() => {
        setVisible(false);
        current += 1;
        showTimer = window.setTimeout(cycle, 6000 + (current % 3) * 1500);
      }, 4000);
    }

    showTimer = window.setTimeout(cycle, 2500);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [order, reduce]);

  if (reduce) return null;

  const index = order[step % order.length];
  const buyer = BUYERS[index];
  const mins = 2 + ((index * 7 + step) % 38);
  const color = AVATAR_COLORS[index % AVATAR_COLORS.length];

  return (
    <div className="hide-on-keyboard pointer-events-none fixed bottom-[calc(var(--mobile-chrome-bottom)+0.5rem)] left-3 z-40 sm:left-5 lg:!bottom-6">
      <AnimatePresence>
        {visible ? (
          <motion.aside
            key={`${index}-${step}`}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 340, damping: 28 }}
            className="pointer-events-auto flex max-w-[min(16.5rem,calc(100vw-1.5rem))] items-center gap-2.5 rounded-full border border-line/60 bg-white/95 py-1.5 pl-1.5 pr-4 shadow-lift backdrop-blur-xl"
            role="status"
            aria-live="polite"
          >
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-sm font-semibold text-white ${color}`}
              aria-hidden="true"
            >
              {buyer.name[0]}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] font-semibold text-ink">
                {buyer.name} <span className="font-normal text-ink-muted">· {buyer.city}</span>
              </span>
              <span className="flex items-center gap-1 text-[11px] text-ink-muted">
                <BadgeCheck size={12} className="shrink-0 text-success" aria-hidden="true" />
                <span className="truncate">ordered this · {mins} min ago</span>
              </span>
            </span>
          </motion.aside>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
