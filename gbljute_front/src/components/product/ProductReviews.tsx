'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-toastify';
import { useAppSelector } from '@/store';
import {
  useCreateProductReviewMutation,
  useGetProductReviewsQuery,
} from '@/services/api';
import { t } from '@/i18n/dictionary';
import { LOCALE_INTL } from '@/i18n/locales';
import type { ProductReview } from '@/types';

export function ProductReviews({
  productId,
  productSlug,
  averageRating,
  totalReviews,
}: {
  productId: string;
  productSlug?: string;
  averageRating: number;
  totalReviews: number;
}) {
  const { language } = useAppSelector((state) => state.locale);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const copy = t(language);
  const locale = LOCALE_INTL[language];
  const { data, isSuccess } = useGetProductReviewsQuery({ productId, limit: 50 });
  const [createReview, { isLoading }] = useCreateProductReviewMutation();
  const reviews = useMemo(() => data?.data.data ?? [], [data]);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const trackRef = useRef<HTMLDivElement>(null);

  const breakdown = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    for (const review of reviews) {
      if (review.rating >= 1 && review.rating <= 5) {
        counts[review.rating - 1] = (counts[review.rating - 1] ?? 0) + 1;
      }
    }
    return counts;
  }, [reviews]);

  const onSubmit = async () => {
    try {
      await createReview({
        productId,
        rating,
        comment: comment.trim() || undefined,
      }).unwrap();
      toast.success(copy.product.added);
      setOpen(false);
      setComment('');
      setRating(5);
    } catch (error) {
      const message =
        error && typeof error === 'object' && 'data' in error
          ? String((error as { data?: { message?: string } }).data?.message ?? '')
          : '';
      toast.error(message || copy.product.outOfStock);
    }
  };

  const scrollBy = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth * 0.9, behavior: 'smooth' });
  };

  const writeAction = isAuthenticated ? (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="rounded-full border border-ink px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] transition hover:bg-ink hover:text-canvas"
    >
      {copy.product.writeReview}
    </button>
  ) : (
    <Link
      href={`/login?next=${encodeURIComponent(`/${productSlug || productId}`)}`}
      className="text-sm text-ink-muted underline underline-offset-4 hover:text-ink"
    >
      {copy.product.signInToReview}
    </Link>
  );

  // The product's stored counters can lag behind; trust the loaded reviews when they disagree.
  const count = Math.max(totalReviews, reviews.length);
  const average =
    totalReviews > 0 && averageRating > 0
      ? averageRating
      : reviews.length
        ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
        : 0;
  const rounded = Math.round(average);

  return (
    <section className="mt-14 border-t border-line pt-8" aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 id="reviews-title" className="font-display text-xl font-bold sm:text-2xl">
            {copy.product.customerReviews}
          </h2>
          <p className="flex items-center gap-2 text-sm text-ink-muted">
            <span className="text-jute" aria-hidden>
              {'★'.repeat(rounded)}
              <span className="text-line">{'★'.repeat(5 - rounded)}</span>
            </span>
            <span>
              <span className="font-semibold text-ink">
                {average > 0 ? average.toFixed(1) : '—'}
              </span>{' '}
              · {count} {copy.product.reviews}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {reviews.length > 1 ? (
            <div className="hidden gap-2 sm:flex">
              <button
                type="button"
                aria-label={copy.product.prevReviews}
                onClick={() => scrollBy(-1)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink transition hover:border-ink"
              >
                <Arrow direction="left" />
              </button>
              <button
                type="button"
                aria-label={copy.product.nextReviews}
                onClick={() => scrollBy(1)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink transition hover:border-ink"
              >
                <Arrow direction="right" />
              </button>
            </div>
          ) : null}
          {writeAction}
        </div>
      </div>

      {reviews.length === 0 ? (
        // Only claim "no reviews" once the list really loaded empty, not after a failed request.
        isSuccess ? <p className="mt-4 text-sm text-ink-muted">{copy.product.noReviews}</p> : null
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
          <div className="hidden space-y-1.5 self-start lg:block">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = breakdown[star - 1] ?? 0;
              const pct = reviews.length ? Math.round((count / reviews.length) * 100) : 0;
              return (
                <div key={star} className="flex items-center gap-2 text-xs text-ink-muted">
                  <span className="w-7">{star} ★</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand">
                    <div className="h-full bg-sage-dark" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-5 text-right">{count}</span>
                </div>
              );
            })}
          </div>

          <div
            ref={trackRef}
            className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0"
          >
            {reviews.map((review) => (
              <ReviewCard
                key={review._id}
                review={review}
                locale={locale}
                verifiedLabel={copy.product.verifiedPurchase}
                readMoreLabel={copy.home.readMore}
                showLessLabel={copy.product.showLess}
              />
            ))}
          </div>
        </div>
      )}

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-canvas p-6 shadow-xl">
            <h3 className="font-display text-xl font-bold">{copy.product.writeReview}</h3>
            <div className="mt-4 flex gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`${value} ${copy.product.stars}`}
                  onClick={() => setRating(value)}
                  className={`text-2xl ${value <= rating ? 'text-jute' : 'text-line'}`}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={4}
              placeholder={copy.product.reviewComment}
              className="mt-4 w-full rounded-xl border border-line bg-transparent px-3 py-2 text-sm outline-none focus:border-ink"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="px-4 py-2 text-sm text-ink-muted" onClick={() => setOpen(false)}>
                ×
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void onSubmit()}
                className="rounded-full bg-sage-dark px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white disabled:opacity-40"
              >
                {copy.product.submitReview}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function ReviewCard({
  review,
  locale,
  verifiedLabel,
  readMoreLabel,
  showLessLabel,
}: {
  review: ProductReview;
  locale: string;
  verifiedLabel: string;
  readMoreLabel: string;
  showLessLabel: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const name =
    typeof review.user === 'string' ? 'Customer' : review.user?.name?.trim() || 'Customer';
  const date = new Date(review.createdAt).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const comment = review.comment?.trim() ?? '';
  const isLong = comment.length > 160;
  return (
    <article className="flex w-[80%] shrink-0 snap-start flex-col rounded-2xl border border-line p-4 sm:w-[18rem]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-jute" aria-label={`${review.rating}/5`}>
          {'★'.repeat(review.rating)}
          <span className="text-line">{'★'.repeat(5 - review.rating)}</span>
        </p>
        <p className="text-[11px] text-ink-muted">{date}</p>
      </div>
      {comment ? (
        <p
          className={`mt-2 text-sm leading-6 text-ink-muted ${
            expanded ? '' : 'line-clamp-4'
          }`}
        >
          {comment}
        </p>
      ) : null}
      {isLong ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-1 self-start text-xs font-semibold text-ink underline underline-offset-4"
        >
          {expanded ? showLessLabel : readMoreLabel}
        </button>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-3 text-xs">
        <span className="font-semibold text-ink">{name}</span>
        {review.isVerifiedPurchase ? (
          <span className="text-[10px] uppercase tracking-[0.14em] text-sage-dark">
            · {verifiedLabel}
          </span>
        ) : null}
      </div>
    </article>
  );
}

function Arrow({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d={direction === 'left' ? 'M14.5 6 8.5 12l6 6' : 'M9.5 6l6 6-6 6'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
