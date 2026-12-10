import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  PaginatedResponse,
  ProductReview,
} from '@/types';

export const reviewsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getProductReviews: builder.query<
      ApiSuccessResponse<PaginatedResponse<ProductReview>>,
      { productId: string; page?: number; limit?: number }
    >({
      query: ({ productId, page = 1, limit = 50 }) =>
        `/reviews?productId=${productId}&page=${page}&limit=${limit}`,
      providesTags: (_result, _error, { productId }) => [
        { type: 'Reviews', id: productId },
      ],
    }),
    createProductReview: builder.mutation<
      ApiSuccessResponse<ProductReview>,
      { productId: string; rating: number; comment?: string }
    >({
      query: (body) => ({ url: '/reviews', method: 'POST', body }),
      invalidatesTags: (_result, _error, { productId }) => [
        { type: 'Reviews', id: productId },
        { type: 'Product', id: productId },
      ],
    }),
  }),
});

export const { useGetProductReviewsQuery, useCreateProductReviewMutation } = reviewsApi;
