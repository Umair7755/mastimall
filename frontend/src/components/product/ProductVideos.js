"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Inline product videos on the PDP — autoplay (muted) under the price.
 * Renders nothing when the product has no videos.
 */
export function ProductVideos({ product }) {
  const videos = useMemo(
    () => (product?.videos || []).filter((item) => typeof item?.url === "string" && item.url.trim()),
    [product?.videos]
  );
  const [active, setActive] = useState(0);
  const videoRef = useRef(null);
  const cover = product?.images?.[0]?.url || "";
  const safeIndex = videos.length ? Math.min(active, videos.length - 1) : 0;
  const current = videos[safeIndex];

  useEffect(() => {
    if (!current?.url) return undefined;
    const node = videoRef.current;
    if (!node) return undefined;
    node.load();
    const play = node.play();
    if (play?.catch) play.catch(() => null);
    return undefined;
  }, [safeIndex, current?.url]);

  if (!videos.length || !current?.url) return null;

  return (
    <section className="mt-4 overflow-hidden rounded-3xl border border-emerald-200/70 bg-gradient-to-b from-[#ecfdf5] via-[#f0fdf4] to-white p-3 shadow-[0_12px_40px_-28px_rgba(16,185,129,0.55)] sm:p-4">
      <div className="text-center">
        <h2 className="font-display text-base font-semibold text-ink sm:text-lg">Quick product videos before you order.</h2>
        <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">We only sell what we show in the videos.</p>
      </div>

      <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-2xl bg-ink shadow-lg ring-1 ring-black/5">
        <video
          ref={videoRef}
          key={current.url}
          src={current.url}
          className="absolute inset-0 h-full w-full object-contain"
          controls
          playsInline
          autoPlay
          muted
          loop
          preload="auto"
          poster={cover || undefined}
        />
      </div>

      {videos.length > 1 ? (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {videos.map((item, index) => (
            <button
              key={item.url}
              type="button"
              onClick={() => setActive(index)}
              className={`min-h-9 rounded-full px-3 text-xs font-semibold transition ${
                index === safeIndex
                  ? "bg-ink text-white"
                  : "bg-white text-ink ring-1 ring-emerald-200 hover:bg-emerald-50"
              }`}
            >
              Video {index + 1}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
