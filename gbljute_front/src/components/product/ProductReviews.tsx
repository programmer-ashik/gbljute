'use client';

import { useMemo, useState } from 'react';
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
  const { data } = useGetProductReviewsQuery({ productId, limit: 50 });
  const [createReview, { isLoading }] = useCreateProductReviewMutation();
  const reviews = data?.data.data ?? [];
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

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

  return (
    <section className="mt-16 border-t border-line pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold">{copy.product.customerReviews}</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {averageRating > 0 ? averageRating.toFixed(1) : '—'} · {totalReviews} {copy.product.reviews}
          </p>
        </div>
        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-full border border-ink px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em]"
          >
            {copy.product.writeReview}
          </button>
        ) : (
          <Link
            href={`/login?next=${encodeURIComponent(`/${productSlug || productId}`)}`}
            className="text-sm text-ink-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {copy.product.signInToReview}
          </Link>
        )}
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[16rem_1fr]">
        <div className="space-y-2">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = breakdown[star - 1] ?? 0;
            const pct = reviews.length ? Math.round((count / reviews.length) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2 text-xs text-ink-muted">
                <span className="w-10">{star} ★</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand">
                  <div className="h-full bg-sage-dark" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-6 text-right">{count}</span>
              </div>
            );
          })}
        </div>

        <div className="space-y-4">
          {reviews.length === 0 ? (
            <p className="text-sm text-ink-muted">{copy.product.noReviews}</p>
          ) : (
            reviews.map((review) => (
              <ReviewCard key={review._id} review={review} locale={locale} verifiedLabel={copy.product.verifiedPurchase} />
            ))
          )}
        </div>
      </div>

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
}: {
  review: ProductReview;
  locale: string;
  verifiedLabel: string;
}) {
  const name =
    typeof review.user === 'string' ? 'Customer' : review.user?.name?.trim() || 'Customer';
  const date = new Date(review.createdAt).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  return (
    <article className="rounded-2xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{name}</p>
        <p className="text-xs text-ink-muted">{date}</p>
      </div>
      <p className="mt-1 text-sm text-jute">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</p>
      {review.comment ? <p className="mt-2 text-sm leading-6 text-ink-muted">{review.comment}</p> : null}
      {review.isVerifiedPurchase ? (
        <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-sage-dark">{verifiedLabel}</p>
      ) : null}
    </article>
  );
}
