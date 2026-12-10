import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useDeleteAdminReviewMutation, useGetAdminReviewsQuery } from '@/services/api';
import type { Review } from '@/types';
import { getErrorMessage } from '@/utils';
import { ActionDropdown } from '@/components/ui/ActionDropdown';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import { Pagination } from '@/components/ui/Pagination';
import { FormInput } from '@/components/forms/FormInput';
import { DeleteConfirmToast } from '@/components/categories/DeleteConfirmToast';
import { CustomerDrawer } from '@/components/customers/CustomerDrawer';
import { catalogName, personEmail, personId, personName } from '@/components/customers/customerDisplay';

const PAGE_SIZE = 8;
const confirmToastOptions = {
  autoClose: false as const,
  closeOnClick: false,
  draggable: false,
  closeButton: false,
  className: '!w-[22rem] !max-w-[90vw]',
};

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

  const { data, isLoading, isError } = useGetAdminReviewsQuery({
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

  const handleDelete = (review: Review) => {
    toast.warning(
      ({ closeToast }) => (
        <DeleteConfirmToast
          title="Remove this review?"
          message="The product rating will be recalculated after the review is deleted."
          confirmLabel="Delete review"
          onConfirm={async () => {
            try {
              await deleteReview(review._id).unwrap();
              toast.success('Review deleted');
              closeToast?.();
            } catch (error) {
              toast.error(getErrorMessage(error, 'Failed to delete review'));
            }
          }}
          onCancel={() => closeToast?.()}
        />
      ),
      { ...confirmToastOptions, toastId: `delete-review-${review._id}` },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-page-title">Reviews</h2>
        <p className="text-page-subtitle">
          Product feedback from buyers. Verified purchase means the customer has a paid or fulfilled order for that item.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="md:col-span-2">
          <FormInput
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search reviewer or comment"
            aria-label="Search reviews"
          />
        </div>
        <AnimatedSelect
          aria-label="Filter by rating"
          value={rating}
          onChange={(value) => {
            setRating(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All ratings' },
            { value: '5', label: '5 stars' },
            { value: '4', label: '4 stars' },
            { value: '3', label: '3 stars' },
            { value: '2', label: '2 stars' },
            { value: '1', label: '1 star' },
          ]}
        />
      </div>

      {isLoading && <p className="text-slate-500">Loading reviews...</p>}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">Failed to load reviews.</div>
      )}

      {!isLoading && !isError && (
        <div className="surface-table">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Rating</th>
                  <th className="px-4 py-3 font-medium">Comment</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {reviews.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No reviews found
                    </td>
                  </tr>
                ) : (
                  reviews.map((review) => (
                    <tr key={review._id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          className="font-medium text-slate-900 hover:underline"
                          onClick={() => setCustomerId(personId(review.user))}
                        >
                          {personName(review.user)}
                        </button>
                        <p className="text-xs text-slate-500">{personEmail(review.user)}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {catalogName(review.product)}
                        {review.isVerifiedPurchase && (
                          <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                            Verified
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium">{review.rating}/5</td>
                      <td className="max-w-xs truncate px-4 py-3 text-slate-600">{review.comment || '—'}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <ActionDropdown
                          items={[
                            { label: 'View customer', onClick: () => setCustomerId(personId(review.user)) },
                            { label: 'Delete review', variant: 'danger', onClick: () => handleDelete(review) },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} />
      <CustomerDrawer userId={customerId} onClose={() => setCustomerId(null)} />
    </div>
  );
}
