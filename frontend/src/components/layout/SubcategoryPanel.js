"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Puzzle, Sofa } from "@/components/icons";
import { cn } from "@/lib/cn";

/**
 * Desktop: subcategories opening under their category, inside the browse menu.
 * Phones and tablets use SubcategorySheet instead. Render inside <AnimatePresence>.
 */
export function SubcategoryPanel({ id, category, departmentSlug, pathname, onNavigate }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const isDecor = departmentSlug === "decor";
  const FallbackIcon = isDecor ? Sofa : Puzzle;
  const href = `/${departmentSlug}/${category.slug}`;

  return (
    <motion.div
      ref={ref}
      id={id}
      className="hidden overflow-hidden lg:block"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: reduce ? 0.01 : 0.24, ease: [0.4, 0, 0.2, 1] }}
      onAnimationComplete={(state) => {
        // A category low on the screen opens below the fold: bring the whole list into view.
        if (state?.height === "auto") ref.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
      }}
    >
      <ul className="grid grid-cols-3 gap-2 border-t border-line/55 bg-canvas/60 p-3 xl:grid-cols-4">
        <li>
          <Link
            href={href}
            prefetch={false}
            onClick={onNavigate}
            className={cn(
              "flex h-full min-h-14 items-center justify-between gap-3 rounded-xl px-4 py-2 font-display text-[15px] font-semibold text-white transition hover:brightness-110",
              isDecor
                ? "bg-gradient-to-r from-[#134e4a] to-[#0f766e]"
                : "bg-gradient-to-r from-[#2e1065] via-[#5b21b6] to-[#9333ea]"
            )}
          >
            Shop all
            <ArrowRight size={17} className="shrink-0" aria-hidden="true" />
          </Link>
        </li>
        {(category.children || []).map((child) => {
          const childHref = `${href}/${child.slug}`;
          const active = pathname === childHref;
          return (
            <li key={child.id || child.slug}>
              <Link
                href={childHref}
                prefetch={false}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full min-h-14 items-center gap-3 rounded-xl border bg-white px-3 py-2 font-display text-[15px] font-semibold leading-snug transition hover:border-brand/40 hover:text-brand hover:shadow-soft",
                  active ? "border-brand/40 text-brand" : "border-line/55 text-ink"
                )}
              >
                <span className="flex w-8 shrink-0 justify-center whitespace-nowrap" aria-hidden="true">
                  {child.emoji ? (
                    <span className={cn("leading-none", child.emoji.length > 4 ? "text-base" : "text-2xl")}>{child.emoji}</span>
                  ) : (
                    <FallbackIcon size={20} className="text-ink-muted" />
                  )}
                </span>
                <span className="min-w-0">{child.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </motion.div>
  );
}
