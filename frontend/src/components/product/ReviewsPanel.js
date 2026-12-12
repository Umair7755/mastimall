"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, TextArea } from "@/components/ui/Input";
import { StarPicker, StarRating } from "@/components/product/StarRating";
import { ToyImage } from "@/components/product/ToyImage";
import { apiFetch } from "@/lib/browser";
import { productPath } from "@/lib/paths";

function formatDate(value) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("en-PK", { day: "2-digit", month: "2-digit", year: "numeric" }).format(
      new Date(value)
    );
  } catch {
    return "";
  }
}

function initials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "M";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`.toUpperCase();
}

function ReviewCard({ review, showProductLink = false }) {
  const linkedProduct = showProductLink ? review.product : null;
  const href = linkedProduct?.slug ? productPath(linkedProduct) : "";

  return (
    <article className="border-b border-line/60 py-5 last:border-b-0">
      <StarRating value={review.rating} showCount={false} size={16} />

      <div className="mt-3 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f3e7d8] font-display text-sm font-bold text-ink">
          {initials(review.name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-[15px] font-semibold text-ink">{review.name || "Customer"}</p>
            <span className="rounded-full border border-line/80 bg-[#f8f6f2] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
              Verified
            </span>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">{formatDate(review.createdAt)}</p>
        </div>
      </div>

      {review.title ? <h3 className="mt-3 font-display text-base font-semibold text-ink">{review.title}</h3> : null}
      <p className="mt-1.5 text-[15px] leading-relaxed text-ink/80">{review.text}</p>
      {review.city ? <p className="mt-2 text-xs text-ink-muted">{review.city}</p> : null}

      {linkedProduct && href ? (
        <Link
          href={href}
          prefetch={false}
          className="mt-4 flex items-center gap-3 rounded-2xl bg-[#f8eef2] px-3 py-2.5 transition hover:bg-[#f3e4ea]"
        >
          <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-black/5">
            <ToyImage
              src={linkedProduct.image}
              alt={linkedProduct.title}
              sizes="48px"
              className="object-contain p-1"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-ink-muted">Review for</span>
            <span className="mt-0.5 block truncate text-sm font-semibold text-brand underline-offset-2 hover:underline">
              {linkedProduct.title}
            </span>
          </span>
        </Link>
      ) : null}
    </article>
  );
}

export function ReviewsPanel({ product, initialReviews = [], otherReviews = [] }) {
  const [reviews, setReviews] = useState(initialReviews);
  const [ratingAvg, setRatingAvg] = useState(product.ratingAvg || 0);
  const [ratingCount, setRatingCount] = useState(product.ratingCount || 0);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [rating, setRating] = useState(5);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  const summary = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0];
    for (const review of reviews) {
      const star = Math.min(5, Math.max(1, Number(review.rating) || 0));
      buckets[star - 1] += 1;
    }
    return buckets.reverse();
  }, [reviews]);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setOk("");
    if (!name.trim() || text.trim().length < 8) {
      setError("Please add your name and a short review.");
      return;
    }
    setBusy(true);
    try {
      const data = await apiFetch(`/products/${product.slug}/reviews`, {
        method: "POST",
        body: JSON.stringify({ name, city, title, text, rating }),
      });
      setReviews((prev) => [data.review, ...prev]);
      if (data.rating) {
        setRatingAvg(data.rating.ratingAvg);
        setRatingCount(data.rating.ratingCount);
      }
      setOk("Thank you! Your review is live.");
      setTitle("");
      setText("");
      setRating(5);
    } catch (err) {
      setError(err.message || "Could not save your review.");
    } finally {
      setBusy(false);
    }
  }

  const showOther = !reviews.length && otherReviews.length > 0;

  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl lg:text-[32px]">Customer reviews</h2>
      <div className="mt-4 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-8">
      <div className="min-w-0">
        <div className="rounded-2xl border border-line/70 bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-display text-5xl font-semibold text-ink">{ratingAvg > 0 ? ratingAvg.toFixed(1) : "0.0"}</p>
            <div>
              <StarRating value={ratingAvg} count={ratingCount} size={20} />
              <p className="mt-1 text-sm text-ink-muted">
                {ratingCount === 1 ? "1 review" : `${ratingCount} reviews`}
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-2">
            {summary.map((count, index) => {
              const stars = 5 - index;
              const width = ratingCount ? Math.round((count / ratingCount) * 100) : 0;
              return (
                <div key={stars} className="grid grid-cols-[3rem_1fr_2rem] items-center gap-2 text-sm">
                  <span className="text-ink-muted">{stars}★</span>
                  <span className="h-2 overflow-hidden rounded-full bg-brand-soft">
                    <span className="block h-full rounded-full bg-sun" style={{ width: `${width}%` }} />
                  </span>
                  <span className="text-right text-ink-muted">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        <form onSubmit={onSubmit} className="mt-5 grid gap-3 rounded-2xl border border-line/70 bg-white p-5 shadow-soft">
          <p className="font-display text-xl">Write a review</p>
          <div>
            <p className="mb-2 text-sm text-ink-muted">Your stars</p>
            <StarPicker value={rating} onChange={setRating} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Your name">
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ayesha" required />
            </Field>
            <Field label="City">
              <Input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Lahore" />
            </Field>
          </div>
          <Field label="Title">
            <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Kids loved it" />
          </Field>
          <Field label="Review" error={error}>
            <TextArea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Tell other parents what you liked…"
              required
            />
          </Field>
          {ok ? <p className="text-sm text-success">{ok}</p> : null}
          <Button type="submit" variant="sun" disabled={busy}>
            {busy ? "Sending…" : "Post review"}
          </Button>
        </form>
      </div>

      <div className="min-w-0 rounded-2xl border border-line/70 bg-white px-4 shadow-soft sm:px-5">
        {reviews.length ? (
          <div>
            <h3 className="pt-5 font-display text-lg font-semibold text-ink">
              Reviews for this product ({reviews.length})
            </h3>
            <div className="divide-y divide-line/60">
              {reviews.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
            </div>
          </div>
        ) : (
          <div className="py-5">
            <p className="rounded-xl bg-surface px-4 py-3 text-center text-sm text-ink-muted">This product hasn’t received any reviews yet</p>

            {showOther ? (
              <div className="mt-5">
                <h3 className="font-display text-lg font-semibold text-ink">
                  Reviews for other products ({otherReviews.length})
                </h3>
                <div className="mt-1 divide-y divide-line/60">
                  {otherReviews.map((review) => (
                    <ReviewCard key={review.id} review={review} showProductLink />
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-center text-sm text-ink-muted">
                Be the first to share how your little one liked this item.
              </p>
            )}
          </div>
        )}
      </div>
      </div>
    </section>
  );
}
