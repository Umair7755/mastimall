"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Quote, Star } from "@/components/icons";
import { apiFetch } from "@/lib/browser";

function Stars({ value, size = 14 }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          className={n <= Math.round(value) ? "fill-[#f59e0b] text-[#f59e0b]" : "fill-[#fde68a] text-[#fde68a]"}
        />
      ))}
    </span>
  );
}

/** "What parents say" card in the help panel: overall rating, the newest review, and a link to all reviews. */
export function HelpReviews({ onNavigate }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch("/reviews?limit=1")
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const summary = data?.summary;
  const latest = data?.items?.[0];
  const hasReviews = summary?.count > 0;

  return (
    <Link
      href="/reviews"
      onClick={onNavigate}
      className="group relative block overflow-hidden rounded-2xl border border-[#f5d48a] bg-gradient-to-br from-[#fff8e6] via-[#fffbf2] to-[#ffeef3] p-3.5 shadow-sm transition hover:shadow-md"
    >
      <span
        className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-[#fbbf24]/25 blur-2xl"
        aria-hidden="true"
      />
      <span className="relative flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b45309]">What parents say</span>
        <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#7c3aed]">
          All reviews
          <ChevronRight size={14} className="transition group-hover:translate-x-0.5" />
        </span>
      </span>

      <span className="relative mt-2 flex items-center gap-3">
        <span className="font-display text-3xl font-semibold leading-none text-ink">
          {hasReviews ? summary.average.toFixed(1) : "5.0"}
        </span>
        <span className="min-w-0">
          <Stars value={hasReviews ? summary.average : 5} size={15} />
          <span className="mt-0.5 block text-xs text-ink-muted">
            {hasReviews
              ? `From ${summary.count} happy ${summary.count === 1 ? "customer" : "customers"}`
              : "Real reviews from our customers"}
          </span>
        </span>
      </span>

      {latest?.text ? (
        <span className="relative mt-3 block rounded-xl bg-white/80 p-2.5 ring-1 ring-[#f5d48a]/60">
          <Quote size={14} className="text-[#f59e0b]" aria-hidden="true" />
          <span className="mt-1 line-clamp-2 block text-[13px] leading-snug text-ink">{latest.text}</span>
          <span className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
            <span className="min-w-0 truncate font-semibold">
              {latest.name}
              {latest.city ? ` · ${latest.city}` : ""}
            </span>
            <Stars value={latest.rating} size={11} />
          </span>
        </span>
      ) : null}
    </Link>
  );
}
