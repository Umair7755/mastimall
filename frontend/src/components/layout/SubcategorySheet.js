"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion, useDragControls, useReducedMotion } from "motion/react";
import { ChevronRight, Puzzle, Sofa, X } from "@/components/icons";
import { cn } from "@/lib/cn";

/**
 * Subcategories of one category, sliding up from the bottom over a blurred menu.
 * Render inside <AnimatePresence>. Closes by X, backdrop tap, Escape, or dragging the top down.
 */
export function SubcategorySheet({ category, departmentSlug, pathname, onClose, onNavigate }) {
  const reduce = useReducedMotion();
  const dragControls = useDragControls();
  const panelRef = useRef(null);
  const isDecor = departmentSlug === "decor";
  const FallbackIcon = isDecor ? Sofa : Puzzle;
  const href = `/${departmentSlug}/${category.slug}`;
  const children = category.children || [];

  useEffect(() => {
    const opener = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });
    return () => opener?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60]">
      <motion.div
        className="absolute inset-0 bg-ink/45 backdrop-blur-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduce ? 0.01 : 0.25 }}
        onClick={onClose}
        aria-hidden="true"
      />

      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={category.name}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] w-full flex-col rounded-t-[1.75rem] bg-white shadow-[0_-20px_60px_-12px_rgba(15,23,42,0.45)] outline-none sm:max-w-lg"
        initial={reduce ? { opacity: 0 } : { y: "100%" }}
        animate={reduce ? { opacity: 1 } : { y: 0 }}
        exit={reduce ? { opacity: 0 } : { y: "100%" }}
        transition={reduce ? { duration: 0.01 } : { type: "spring", duration: 0.42, bounce: 0 }}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.8 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 100 || info.velocity.y > 500) onClose();
        }}
      >
        {/* Only the top part drags, so the list below can still scroll. */}
        <div
          className="shrink-0 cursor-grab touch-none select-none px-4 pb-3 pt-2.5 active:cursor-grabbing"
          onPointerDown={(event) => dragControls.start(event)}
        >
          <span className="mx-auto block h-1.5 w-12 rounded-full bg-slate-200" aria-hidden="true" />
          <div className="mt-3 flex items-center gap-3">
            <h2 className="flex min-w-0 flex-1 items-center gap-2 font-display text-xl font-semibold text-ink">
              {category.emoji ? (
                <span className="shrink-0 text-2xl leading-none" aria-hidden="true">
                  {category.emoji}
                </span>
              ) : null}
              <span className="line-clamp-2">{category.name}</span>
            </h2>
            <button
              type="button"
              onClick={onClose}
              onPointerDown={(event) => event.stopPropagation()}
              aria-label="Close subcategories"
              className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-slate-100 text-ink transition hover:bg-slate-200 active:scale-95"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <Link
            href={href}
            prefetch={false}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-2xl px-4 py-4 text-white transition active:scale-[0.99]",
              isDecor
                ? "bg-gradient-to-r from-[#134e4a] to-[#0f766e]"
                : "bg-gradient-to-r from-[#2e1065] via-[#5b21b6] to-[#9333ea]"
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-semibold leading-tight">Shop all</span>
              <span className="mt-1 block text-[13px] leading-snug text-white/85">
                Browse the full {category.name} range
              </span>
            </span>
            <ChevronRight size={20} className="shrink-0" aria-hidden="true" />
          </Link>

          <ul className="mt-2 divide-y divide-slate-100">
            {children.map((child) => {
              const childHref = `${href}/${child.slug}`;
              const active = pathname === childHref;
              return (
                <li key={child.id || child.slug}>
                  <Link
                    href={childHref}
                    prefetch={false}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className="flex min-h-14 items-center gap-3 rounded-xl px-1 py-2 transition active:bg-slate-50"
                  >
                    <span className="flex w-10 shrink-0 justify-center whitespace-nowrap" aria-hidden="true">
                      {child.emoji ? (
                        <span className={cn("leading-none", child.emoji.length > 4 ? "text-base" : "text-2xl")}>
                          {child.emoji}
                        </span>
                      ) : (
                        <FallbackIcon size={20} className="text-ink-muted" />
                      )}
                    </span>
                    <span
                      className={cn(
                        "min-w-0 flex-1 font-display text-[15px] font-semibold leading-snug",
                        active ? (isDecor ? "text-teal-700" : "text-brand") : "text-ink"
                      )}
                    >
                      {child.name}
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </motion.div>
    </div>
  );
}
