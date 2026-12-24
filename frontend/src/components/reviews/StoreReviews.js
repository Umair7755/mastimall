"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Info,
  MapPin,
  MessageSquareHeart,
  PackageOpen,
  ShoppingBag,
  Star,
  ThumbsUp,
} from "@/components/icons";
import { StarRating } from "@/components/product/StarRating";
import { ToyImage } from "@/components/product/ToyImage";
import { apiFetch } from "@/lib/browser";
import { productPath } from "@/lib/paths";
import { avatarTone, formatDate, initials } from "@/components/reviews/reviewBits";

const PAGE_SIZE = 12;

/** Store-wide rating: big average, star bars and the share of 4-5 star reviews. */
function Summary({ summary, shown }) {
  const { average, count, breakdown } = summary;
  const happy = breakdown.filter((row) => row.stars >= 4).reduce((total, row) => total + row.count, 0);
  const happyShare = count ? Math.round((happy / count) * 100) : 0;

  return (
    <div className="grid grid-cols-1 gap-6 rounded-2xl p-5 ring-1 ring-line/70 sm:p-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-10 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,15rem)]">
      <div className="flex items-center gap-4 md:flex-col md:items-start md:gap-2 md:border-r md:border-line/70 md:pr-10">
        <p className="flex items-baseline gap-1.5">
          <span className="font-display text-6xl font-semibold leading-none text-ink sm:text-7xl">
            {average.toFixed(1)}
          </span>
          <span className="text-sm font-semibold text-ink-muted">/ 5</span>
        </p>
        <div className="min-w-0">
          <StarRating value={average} showCount={false} size={20} />
          <p className="mt-1.5 text-sm text-ink-muted">
            Based on <span className="font-semibold text-ink">{count === 1 ? "1 review" : `${count} reviews`}</span>
          </p>
        </div>
      </div>

      <ul className="grid content-center gap-2.5" aria-label="Reviews by star rating">
        {breakdown.map((row) => {
          const share = count ? Math.round((row.count / count) * 100) : 0;
          return (
            <li key={row.stars} className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.75rem] items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                {row.stars}
                <Star size={13} className="fill-sun text-sun" aria-hidden="true" />
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-line/60" aria-hidden="true">
                <span
                  className="block h-full rounded-full bg-sun transition-[width] duration-700"
                  style={{ width: `${share}%` }}
                />
              </span>
              <span className="text-right tabular-nums text-ink-muted">
                {row.count}
                <span className="sr-only">
                  {" "}
                  {row.stars}-star {row.count === 1 ? "review" : "reviews"}
                </span>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="grid content-center gap-3 border-t border-line/70 pt-5 md:col-span-2 md:grid-cols-2 lg:col-span-1 lg:grid-cols-1 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <p className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
            <ThumbsUp size={18} aria-hidden="true" />
          </span>
          <span className="min-w-0 text-sm leading-snug text-ink-muted">
            <span className="block font-display text-xl font-semibold text-ink">{happyShare}%</span>
            of reviews give 4 or 5 stars
          </span>
        </p>
        <p className="text-xs leading-relaxed text-ink-muted">
          Showing {shown} of {count}. Every review from our product pages, newest first. Low stars are shown too.
        </p>
      </div>
    </div>
  );
}

/** Long reviews are clamped with a "Read more" toggle. */
function ReviewText({ text = "" }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 220 || text.split("\n").length > 4;
  return (
    <div className="mt-2">
      <p
        className={`whitespace-pre-line text-[15px] leading-relaxed text-ink/80 [overflow-wrap:anywhere] ${
          long && !open ? "line-clamp-4" : ""
        }`}
      >
        {text}
      </p>
      {long ? (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-brand underline-offset-2 hover:underline"
        >
          {open ? "Show less" : "Read more"}
          <ChevronDown size={15} className={`transition ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

function StoreReviewCard({ review }) {
  const product = review.product;
  const href = product?.slug ? productPath(product) : "";
  const date = formatDate(review.createdAt);

  return (
    <li className="group flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-line/70 transition duration-300 hover:-translate-y-0.5 hover:shadow-lift">
      {href ? (
        <Link href={href} prefetch={false} className="block" tabIndex={-1} aria-hidden="true">
          <div className="relative aspect-[16/11] overflow-hidden sm:aspect-[4/3] bg-gradient-to-br from-[#fff7ec] via-[#f3f0ff] to-[#ffe8f1]">
            <ToyImage
              src={product.image}
              alt=""
              sizes="(min-width: 1024px) 340px, (min-width: 640px) 45vw, 92vw"
              className="object-cover transition duration-500 group-hover:scale-105"
            />
          </div>
        </Link>
      ) : null}

      <div className="flex flex-1 flex-col p-5">
        {href ? (
          <Link
            href={href}
            prefetch={false}
            className="group/toy inline-flex min-w-0 items-start gap-1.5 text-sm font-semibold text-ink-muted transition hover:text-brand"
          >
            <span className="line-clamp-2 [overflow-wrap:anywhere]">{product.title}</span>
            <ArrowRight
              size={15}
              className="mt-0.5 shrink-0 transition group-hover/toy:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        ) : null}

        <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 ${href ? "mt-3" : ""}`}>
          <StarRating value={review.rating} showCount={false} size={17} />
          {date ? (
            <time dateTime={review.createdAt} className="text-xs text-ink-muted">
              {date}
            </time>
          ) : null}
        </div>

        {review.title ? (
          <h3 className="mt-3 font-display text-lg font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
            {review.title}
          </h3>
        ) : null}
        <ReviewText text={review.text || ""} />

        <div className="mt-auto pt-5">
          <div className="flex items-center gap-3 border-t border-line/60 pt-4">
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-sm font-bold ${avatarTone(review.name)}`}
              aria-hidden="true"
            >
              {initials(review.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{review.name || "Customer"}</p>
              {review.city ? (
                <p className="flex min-w-0 items-center gap-1 text-xs text-ink-muted">
                  <MapPin size={12} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">{review.city}</span>
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

const STEPS = [
  [ShoppingBag, "Order your toy", "Cash on delivery, all over Pakistan."],
  [PackageOpen, "Open its page", "Find it in the shop or search by name."],
  [Star, "Leave your stars", "Tell other parents what you think."],
];

/** No store reviews yet: show how to leave one instead of an empty box. */
function EmptyReviews() {
  return (
    <div className="mt-6 grid gap-5 rounded-2xl bg-canvas/60 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
      <div>
        <p className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
          <MessageSquareHeart size={22} className="text-brand" aria-hidden="true" />
          Be the first to review a toy
        </p>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {STEPS.map(([Icon, title, text], index) => (
            <li key={title} className="flex gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-line/60">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">
                  {index + 1}. {title}
                </span>
                <span className="block text-xs leading-snug text-ink-muted">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <Link
        href="/toys"
        className="inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-6 font-semibold text-white shadow-press transition hover:-translate-y-0.5"
      >
        Find your toy
      </Link>
    </div>
  );
}

/** The API could not be reached: a quiet note, never the "be the first" invitation. */
function ReviewsUnavailable() {
  return (
    <p className="mt-6 flex items-start gap-3 rounded-2xl p-4 text-sm text-ink-muted ring-1 ring-line/70">
      <Info size={18} className="mt-0.5 shrink-0 text-ink-muted" aria-hidden="true" />
      <span>
        Reviews could not be loaded just now. Please refresh in a moment, or read them on each toy&apos;s page.
      </span>
    </p>
  );
}

/** Reviews written on our own product pages, with the store-wide star breakdown. */
export function StoreReviews({ initial }) {
  const [items, setItems] = useState(initial?.items || []);
  const [page, setPage] = useState(initial?.page || 1);
  const [pages, setPages] = useState(initial?.pages || 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const summary = initial?.summary;

  async function loadMore() {
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch(`/reviews?page=${page + 1}&limit=${PAGE_SIZE}`);
      const fresh = data.items || [];
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...fresh.filter((item) => !seen.has(item.id))];
      });
      setPage(data.page || page + 1);
      if (!fresh.length) setPages(page);
    } catch (err) {
      // An older API has no paged endpoint: just stop offering more.
      if (err?.status === 404) setPages(page);
      else setError("More reviews could not be loaded. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  let body;
  if (!initial || !summary) body = <ReviewsUnavailable />;
  else if (!summary.count || !items.length) body = <EmptyReviews />;
  else {
    body = (
      <>
        <div className="mt-6">
          <Summary summary={summary} shown={items.length} />
        </div>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {items.map((review) => (
            <StoreReviewCard key={review.id} review={review} />
          ))}
        </ul>
        {error ? (
          <p className="mt-4 text-center text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        {page < pages ? (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={busy}
              className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-ink bg-white px-7 font-semibold text-ink transition hover:bg-ink hover:text-white disabled:opacity-60"
            >
              {busy ? "Loading…" : "Load more reviews"}
              {busy ? null : <ChevronDown size={17} aria-hidden="true" />}
            </button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <section
      id="store-reviews"
      aria-labelledby="store-reviews-title"
      className="min-w-0 scroll-mt-44 rounded-card border border-line/60 bg-white p-5 shadow-soft sm:p-8"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#be185d]">From our shoppers</p>
        <h2 id="store-reviews-title" className="mt-2 font-display text-2xl font-semibold text-ink sm:text-3xl">
          Reviews on our toys
        </h2>
        <p className="mt-2 text-ink-muted">What parents said about the toys they bought. Tap a toy to see it.</p>
      </div>
      {body}
    </section>
  );
}
