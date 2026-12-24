"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play } from "@/components/icons";
import { HeroSlide } from "@/components/home/HeroSlide";
import { usePageVisible } from "@/hooks/usePageVisible";
import { cn } from "@/lib/cn";
import { CONTAINER } from "@/lib/layout";

const SLIDE_MS = 6500;
const SWIPE_PX = 45;

/** Home banners managed in Admin → Home banners. Nothing is drawn when there are none. */
export function HeroSlider({ slides = [], products = [] }) {
  const [current, setCurrent] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef(null);
  const pageVisible = usePageVisible();
  const reduceMotion = useReducedMotion();

  const count = slides.length;
  const index = count ? current % count : 0;
  const playing = count > 1 && !paused && !hovered && pageVisible && !reduceMotion;

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setTimeout(() => setCurrent((index + 1) % count), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [playing, index, count]);

  if (!count) return null;

  const go = (next) => setCurrent((next + count) % count);

  function onTouchEnd(event) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || count < 2) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1));
  }

  const arrow =
    "absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/40 " +
    "bg-black/35 text-white transition hover:bg-brand md:grid";

  return (
    <section aria-label="Offers" aria-roledescription="carousel" className={`${CONTAINER} py-3 lg:py-4`}>
      <div
        // Sideways swipes belong to the banner; otherwise Chrome reads a swipe to the right as "go back".
        className="@container relative grid touch-pan-y touch-pinch-zoom min-h-[clamp(25rem,64svh,32rem)] overflow-hidden rounded-[1.35rem] shadow-soft md:min-h-[clamp(23rem,58vh,35rem)] lg:rounded-[1.75rem]"
        onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => event.target.matches(":focus-visible") && setHovered(true)}
        onBlur={() => setHovered(false)}
        onTouchStart={(event) => {
          touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
        }}
        onTouchEnd={onTouchEnd}
      >
        {/* All banners share one grid cell, so the box is as tall as the longest text and never jumps. */}
        {slides.map((slide, position) => (
          <div
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${position + 1} of ${count}`}
            inert={position !== index}
            className={cn("min-w-0 transition-opacity duration-700 [grid-area:1/1]", position === index ? "opacity-100" : "opacity-0")}
          >
            <HeroSlide slide={slide} products={products} priority={position === 0} />
          </div>
        ))}

        {count > 1 ? (
          <>
            <button type="button" aria-label="Previous banner" onClick={() => go(index - 1)} className={cn(arrow, "left-3 lg:left-5")}>
              <ChevronLeft aria-hidden="true" size={22} />
            </button>
            <button type="button" aria-label="Next banner" onClick={() => go(index + 1)} className={cn(arrow, "right-3 lg:right-5")}>
              <ChevronRight aria-hidden="true" size={22} />
            </button>

            <div className="absolute inset-x-0 bottom-1.5 z-10 flex items-center justify-center">
              {slides.map((slide, position) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Show banner ${position + 1}`}
                  aria-current={position === index ? "true" : undefined}
                  onClick={() => go(position)}
                  className="grid h-9 min-w-6 place-items-center px-1"
                >
                  <span
                    className={cn(
                      "block h-2 rounded-full shadow-sm transition-all duration-300",
                      position === index ? "w-7 bg-sun" : "w-2 bg-white/75"
                    )}
                  />
                </button>
              ))}
              {reduceMotion ? null : (
                <button
                  type="button"
                  aria-label={paused ? "Play banners" : "Pause banners"}
                  onClick={() => setPaused((value) => !value)}
                  className="grid h-9 w-9 place-items-center text-white/90"
                >
                  {paused ? <Play aria-hidden="true" size={14} fill="currentColor" /> : <Pause aria-hidden="true" size={14} fill="currentColor" />}
                </button>
              )}
            </div>

            {playing ? (
              <span
                key={index}
                aria-hidden="true"
                className="hero-progress absolute inset-x-0 bottom-0 z-10 h-1 bg-sun"
                style={{ animationDuration: `${SLIDE_MS}ms` }}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
