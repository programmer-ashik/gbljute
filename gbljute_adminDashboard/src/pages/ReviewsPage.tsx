import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useDeleteAdminReviewMutation, useGetAdminReviewsQuery } from '@/services/api';
import type { Review } from '@/types';
import { getErrorMessage } from '@/utils';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Icon,
  IconButton,
  LoadingRegion,
  PageHeader,
  Pagination,
  Skeleton,
  useConfirm,
} from '@/components/ui';
import { FormInput } from '@/components/forms/FormInput';
import { CustomerDrawer } from '@/components/customers/CustomerDrawer';
import { catalogName, personEmail, personId, personName } from '@/components/customers/customerDisplay';
import { EditOnly } from '@/components/auth/ReadOnly';

const PAGE_SIZE = 10;
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function ReviewsPage() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [rating, setRating] = useState('');
  const [customerId, setCustomerId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const confirm = useConfirm();
  const { data, isLoading, isFetching, isError, refetch } = useGetAdminReviewsQuery({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
    rating: rating ? Number(rating) : undefined,
  });
  const [deleteReview] = useDeleteAdminReviewMutation();

  const reviews = data?.data.data ?? [];
  const total = data?.data.total ?? 0;

  useEffect(() => {
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (page > totalPages) setPage(totalPages);
  }, [page, total]);

  const handleDelete = async (review: Review) => {
    const ok = await confirm({
      title: 'Delete this review?',
      message: `The ${review.rating}-star review by ${personName(review.user)} is removed and the product rating is recalculated.`,
      confirmLabel: 'Delete review',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteReview(review._id).unwrap();
      toast.success('Review deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete review'));
    }
  };

  const ratingFilters = [
    { value: '', label: 'All' },
    { value: '5', label: '5 ★' },
    { value: '4', label: '4 ★' },
    { value: '3', label: '3 ★' },
    { value: '2', label: '2 ★' },
    { value: '1', label: '1 ★' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews"
        description="Product feedback from buyers. “Verified” means the customer has a paid or fulfilled order for that product."
      />

      <div className="surface-card flex flex-col gap-3 p-3 md:flex-row md:items-center">
        <div role="radiogroup" aria-label="Rating" className="flex gap-1 overflow-x-auto">
          {ratingFilters.map((item) => {
            const active = rating === item.value;
            return (
              <button
                key={item.value || 'all'}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={item.value ? `${item.value} stars` : 'All ratings'}
                onClick={() => {
                  setRating(item.value);
                  setPage(1);
                }}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  active ? 'bg-forest text-white' : 'text-secondary-text hover:bg-surface-foreground hover:text-heading'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div className="relative min-w-0 flex-1 md:ml-auto md:max-w-sm">
          <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-text" />
          <FormInput
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Reviewer or words in the comment"
            aria-label="Search reviews"
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingRegion label="Loading reviews…">
          <div className="space-y-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="surface-card space-y-3 p-5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-40" />
              </div>
            ))}
          </div>
        </LoadingRegion>
      ) : isError ? (
        <Alert
          tone="danger"
          title="Reviews could not be loaded"
          action={
            <Button variant="secondary" size="sm" icon="refresh" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      ) : reviews.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon="star"
            title={search || rating ? 'No reviews match' : 'No reviews yet'}
            description={search || rating ? 'Try another rating or search.' : 'Reviews appear here when buyers rate a product.'}
          />
        </div>
      ) : (
        <>
          <ul className={`space-y-3 transition-opacity ${isFetching ? 'opacity-70' : ''}`}>
            {reviews.map((review) => (
              <ReviewCard
                key={review._id}
                review={review}
                onCustomer={() => setCustomerId(personId(review.user))}
                onDelete={() => void handleDelete(review)}
              />
            ))}
          </ul>
          <Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} itemLabel="reviews" />
        </>
      )}

      <CustomerDrawer userId={customerId} onClose={() => setCustomerId(null)} />
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  const full = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => (
        <svg key={index} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className={index < full ? 'text-jute' : 'text-border-strong'}>
          <path fill="currentColor" d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z" />
        </svg>
      ))}
    </span>
  );
}

function ReviewCard({ review, onCustomer, onDelete }: { review: Review; onCustomer: () => void; onDelete: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const comment = review.comment?.trim() ?? '';
  const long = comment.length > 280;
  const lowRating = review.rating <= 2;
  return (
    <li className={`surface-card p-5 ${lowRating ? 'border-l-[3px] border-l-warning' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Stars rating={review.rating} />
            <span className="text-sm font-medium text-heading">{catalogName(review.product)}</span>
            {review.isVerifiedPurchase && (
              <Badge tone="success" icon="checkCircle">
                Verified
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-text">
            <button type="button" className="font-medium text-secondary-text hover:text-heading hover:underline" onClick={onCustomer}>
              {personName(review.user)}
            </button>
            {personEmail(review.user) && <> · {personEmail(review.user)}</>} ·{' '}
            <time dateTime={review.createdAt}>{dateFormat.format(new Date(review.createdAt))}</time>
          </p>
        </div>
        <div className="flex items-center gap-0.5">
          <IconButton icon="user" size="sm" label={`Open ${personName(review.user)}`} onClick={onCustomer} />
          <EditOnly><IconButton icon="trash" size="sm" label="Delete review" className="hover:!bg-error-muted hover:!text-error" onClick={onDelete} /></EditOnly>
        </div>
      </div>
      {comment ? (
        <div className="mt-3">
          <p className={`whitespace-pre-line text-sm leading-relaxed text-primary-text ${long && !expanded ? 'line-clamp-3' : ''}`}>{comment}</p>
          {long && (
            <button type="button" className="mt-1 text-sm font-medium text-accent hover:underline" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm italic text-muted-text">No written comment.</p>
      )}
    </li>
  );
}
