"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ToyImage } from "@/components/product/ToyImage";
import { cn } from "@/lib/cn";
import { CONTAINER } from "@/lib/layout";
import { isPhoto } from "@/lib/paths";

/** Only this department is shown for now. */
const DEPARTMENT = "toys";
const BORDERS = ["text-brand", "text-[#e11d48]", "text-[#d97706]", "text-[#0f766e]"];

/** "Big Savings Corner (Deals & Offers)" → "Big Savings Corner": the full name is on the category page. */
function shortName(name) {
  return String(name || "").replace(/\s*\([^)]*\)\s*$/, "") || name;
}

/** Every active category, in admin order. Picture: admin photo, else a real product of that category, else the emoji. */
function buildTiles(departments, products) {
  const photos = new Map();
  for (const product of products) {
    const slug = product.pathCategory?.slug;
    const url = product.images?.[0]?.url;
    if (product.department?.slug === DEPARTMENT && isPhoto(url) && !photos.has(slug)) photos.set(slug, url);
  }
  const department = departments.find((dept) => dept.slug === DEPARTMENT);
  return (department?.categories || [])
    .filter((category) => category.active !== false)
    .map((category) => {
      const photo = isPhoto(category.image) ? category.image : photos.get(category.slug);
      return {
        href: `/${DEPARTMENT}/${category.slug}`,
        name: shortName(category.name),
        emoji: category.emoji,
        color: category.color || "#EEF0FF",
        image: photo || (category.emoji ? "" : category.image),
      };
    });
}

function CategoryTile({ tile, border, index }) {
  // Each circle beats a little after the one before it, so the row ripples instead of jumping together.
  const beat = { animationDelay: `${index * 0.22}s` };
  return (
    <Link
      href={tile.href}
      prefetch={false}
      className="group flex w-[5.5rem] shrink-0 snap-start flex-col items-center gap-2 rounded-2xl text-center sm:w-28 md:w-1/6 md:px-1 xl:w-[12.5%]"
    >
      <span className="relative h-20 w-20 transition-transform duration-300 group-hover:-translate-y-1 sm:h-[5.5rem] sm:w-[5.5rem] lg:h-28 lg:w-28">
        <span aria-hidden="true" className={cn("absolute inset-0 animate-heart-glow motion-reduce:animate-none rounded-full bg-current opacity-0", border)} style={beat} />
        <svg viewBox="0 0 100 100" aria-hidden="true" className={cn("absolute inset-0 h-full w-full", border)}>
          <circle
            cx="50"
            cy="50"
            r="48"
            pathLength="100"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray="2.6 2.4"
            className="category-border"
          />
        </svg>
        <span
          className="absolute inset-[7%] animate-heartbeat motion-reduce:animate-none overflow-hidden rounded-full"
          style={{ ...beat, backgroundColor: `color-mix(in srgb, ${tile.color} 26%, white)` }}
        >
          {tile.image ? (
            <ToyImage
              src={tile.image}
              alt=""
              sizes="120px"
              className={cn(
                "transition-transform duration-300 group-hover:scale-110",
                isPhoto(tile.image) ? "object-cover" : "object-contain p-3 lg:p-4"
              )}
            />
          ) : (
            <span aria-hidden="true" className="grid h-full place-items-center font-display text-3xl lg:text-5xl">
              {tile.emoji || tile.name.slice(0, 1)}
            </span>
          )}
        </span>
      </span>
      <span className="line-clamp-2 font-display text-[13px] font-semibold leading-tight text-balance text-ink transition group-hover:text-brand lg:text-[15px]">
        {tile.name}
      </span>
    </Link>
  );
}

/** Round toy category pictures at the top of home. Phones swipe; wider screens show six or eight, with arrows for the rest. */
export function CategoryStrip({ departments = [], products = [] }) {
  const scroller = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const tiles = useMemo(() => buildTiles(departments, products), [departments, products]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return undefined;
    function sync() {
      const start = node.scrollLeft <= 4;
      const end = node.scrollLeft >= node.scrollWidth - node.clientWidth - 4;
      setEdge((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    }
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    node.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", sync);
    };
  }, [tiles.length]);

  if (!tiles.length) return null;

  function move(direction) {
    const node = scroller.current;
    node?.scrollBy({ left: direction * node.clientWidth * 0.75, behavior: "smooth" });
  }

  // Nothing more to see: no arrows, and the pictures sit in the middle.
  const fits = edge.start && edge.end;
  // Same look as the arrows on the Featured row (ProductMarquee). The top margin centres them on the circles.
  const arrow = cn(
    "mt-[1.875rem] hidden h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-white bg-ink text-sun",
    "shadow-[0_6px_16px_-6px_rgb(15_23_42_/_0.5)] ring-1 ring-ink/10 transition active:scale-95 lg:mt-[2.625rem]",
    "disabled:cursor-default disabled:opacity-35 disabled:active:scale-100",
    !fits && "md:grid"
  );

  return (
    <nav aria-label="Shop by category" className={`${CONTAINER} pt-3 lg:pt-4`}>
      <div className="flex items-start gap-3 md:px-4 lg:gap-5 lg:px-10 xl:px-[6%]">
        <button type="button" aria-label="Previous categories" disabled={edge.start} onClick={() => move(-1)} className={arrow}>
          <ChevronLeft className="h-5 w-5" strokeWidth={2.75} aria-hidden="true" />
        </button>
        <div
          ref={scroller}
          className={cn(
            "no-scrollbar -mx-2 flex min-w-0 flex-1 snap-x scroll-px-3 gap-2 overflow-x-auto overscroll-x-contain px-3 pb-1 pt-2",
            "sm:gap-4 md:mx-0 md:scroll-px-0 md:gap-0 md:px-0",
            fits && "md:justify-center"
          )}
        >
          {tiles.map((tile, index) => (
            <CategoryTile key={tile.href} tile={tile} index={index} border={BORDERS[index % BORDERS.length]} />
          ))}
        </div>
        <button type="button" aria-label="More categories" disabled={edge.end} onClick={() => move(1)} className={arrow}>
          <ChevronRight className="h-5 w-5" strokeWidth={2.75} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
