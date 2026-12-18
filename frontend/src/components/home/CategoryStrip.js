"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ToyImage } from "@/components/product/ToyImage";
import { cn } from "@/lib/cn";
import { CONTAINER } from "@/lib/layout";
import { isPhoto } from "@/lib/paths";

/** Every department is shown: Toys first, then Decor, then any other department in admin order. */
const DEPARTMENT_ORDER = ["toys", "decor"];
const BORDERS = ["text-brand", "text-[#e11d48]", "text-[#d97706]", "text-[#0f766e]"];
/** Pixels per second. Positive = the row glides to the right. */
const SPEED = 34;
/** After a swipe or drag, wait this long before gliding again. */
const RESUME_AFTER_MS = 1800;

/** "Big Savings Corner (Deals & Offers)" → "Big Savings Corner": the full name is on the category page. */
function shortName(name) {
  return String(name || "").replace(/\s*\([^)]*\)\s*$/, "") || name;
}

function departmentRank(slug) {
  const index = DEPARTMENT_ORDER.indexOf(slug);
  return index === -1 ? DEPARTMENT_ORDER.length : index;
}

/**
 * Every active category of every department: Toys first, then Decor, each in admin order.
 * Picture: admin photo, else a real product of that category, else the emoji.
 */
function buildTiles(departments, products) {
  const photos = new Map();
  for (const product of products) {
    const key = `${product.department?.slug}/${product.pathCategory?.slug}`;
    const url = product.images?.[0]?.url;
    if (isPhoto(url) && !photos.has(key)) photos.set(key, url);
  }
  return [...departments]
    .filter((department) => department.active !== false)
    .sort((a, b) => departmentRank(a.slug) - departmentRank(b.slug))
    .flatMap((department) =>
      (department.categories || [])
        .filter((category) => category.active !== false)
        .map((category) => {
          const photo = isPhoto(category.image) ? category.image : photos.get(`${department.slug}/${category.slug}`);
          return {
            href: `/${department.slug}/${category.slug}`,
            name: shortName(category.name),
            emoji: category.emoji,
            color: category.color || "#EEF0FF",
            image: photo || (category.emoji ? "" : category.image),
          };
        })
    );
}

function CategoryTile({ tile, border, index, copy }) {
  // Each circle beats a little after the one before it, so the row ripples instead of jumping together.
  const beat = { animationDelay: `${(index % 12) * 0.22}s` };
  return (
    <Link
      href={tile.href}
      prefetch={false}
      draggable={false}
      tabIndex={copy ? -1 : undefined}
      aria-hidden={copy || undefined}
      className="group flex w-[6.25rem] shrink-0 select-none flex-col items-center gap-2 rounded-2xl px-1 text-center sm:w-32 lg:w-40"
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
          className="pointer-events-none absolute inset-[7%] animate-heartbeat motion-reduce:animate-none overflow-hidden rounded-full"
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

/**
 * Round toy category pictures at the top of home, gliding sideways on their own like a film strip.
 * Pauses on hover / keyboard focus, can be swiped or dragged, and stands still for "reduce motion".
 */
export function CategoryStrip({ departments = [], products = [] }) {
  const tiles = useMemo(() => buildTiles(departments, products), [departments, products]);
  const viewport = useRef(null);
  const track = useRef(null);
  const firstSet = useRef(null);
  // One "set" is the categories repeated until it is wider than the screen; two sets make the loop seamless.
  const [reps, setReps] = useState(1);
  const motion = useRef({ offset: 0, setWidth: 0, hover: false, focus: false, drag: null, resumeAt: 0, visible: true, moved: false });

  useEffect(() => {
    const box = viewport.current;
    const set = firstSet.current;
    const strip = track.current;
    if (!box || !set || !strip || !tiles.length) return undefined;
    const state = motion.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");

    function paint() {
      strip.style.transform = `translate3d(${state.offset - state.setWidth}px,0,0)`;
    }
    function measure() {
      const width = set.getBoundingClientRect().width;
      if (!width) return;
      const single = width / reps;
      const needed = Math.max(1, Math.ceil(box.clientWidth / single));
      if (needed !== reps) {
        setReps(needed);
        return;
      }
      // Keep the same spot in the strip when the width changes.
      state.offset = state.setWidth ? (state.offset / state.setWidth) * width : width;
      state.setWidth = width;
      paint();
    }
    const sizes = new ResizeObserver(measure);
    sizes.observe(box);
    sizes.observe(set);
    const seen = new IntersectionObserver(([entry]) => {
      state.visible = entry.isIntersecting;
    });
    seen.observe(box);

    let frame = 0;
    let last = performance.now();
    function tick(now) {
      const dt = Math.min(64, now - last);
      last = now;
      const paused = state.hover || state.focus || state.drag || now < state.resumeAt || !state.visible || still.matches;
      if (!paused && state.setWidth) {
        state.offset = (state.offset + (SPEED * dt) / 1000) % state.setWidth;
        paint();
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
    };
  }, [reps, tiles.length]);

  if (!tiles.length) return null;

  function onPointerDown(event) {
    if (event.button !== 0) return;
    const state = motion.current;
    state.drag = { x: event.clientX, offset: state.offset, id: event.pointerId };
    state.moved = false;
  }
  function onPointerMove(event) {
    const state = motion.current;
    const drag = state.drag;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!state.moved && Math.abs(dx) < 6) return;
    if (!state.moved) {
      state.moved = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    const width = state.setWidth || 1;
    state.offset = ((((drag.offset + dx) % width) + width) % width);
    track.current.style.transform = `translate3d(${state.offset - state.setWidth}px,0,0)`;
  }
  function onPointerEnd(event) {
    const state = motion.current;
    if (!state.drag || state.drag.id !== event.pointerId) return;
    state.drag = null;
    state.resumeAt = performance.now() + RESUME_AFTER_MS;
  }
  function flag(key, value) {
    motion.current[key] = value;
  }
  const sets = [0, 1];
  const set = Array.from({ length: reps }, () => tiles).flat();

  return (
    <nav aria-label="Shop by category" className={`${CONTAINER} pt-3 lg:pt-4`}>
      <div
        ref={viewport}
        className="relative touch-pan-y overflow-hidden pb-1 pt-2 [mask-image:linear-gradient(to_right,transparent,#000_5%,#000_95%,transparent)] md:mx-4 lg:mx-10 xl:mx-[6%]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onMouseEnter={() => flag("hover", true)}
        onMouseLeave={() => flag("hover", false)}
        onFocus={() => flag("focus", true)}
        onBlur={() => flag("focus", false)}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          // A drag that ends on a circle is not a tap.
          if (motion.current.moved) {
            event.preventDefault();
            event.stopPropagation();
            motion.current.moved = false;
          }
        }}
      >
        <div ref={track} className="flex w-max will-change-transform">
          {sets.map((copy) => (
            <div key={copy} ref={copy === 0 ? firstSet : undefined} className="flex shrink-0">
              {set.map((tile, index) => (
                <CategoryTile
                  key={`${copy}-${index}`}
                  tile={tile}
                  index={index}
                  copy={copy === 1 || index >= tiles.length}
                  border={BORDERS[index % BORDERS.length]}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}
