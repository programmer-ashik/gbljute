import { apiSlice } from '../apiSlice';
import type {
  AddCartItemRequest,
  ApiSuccessResponse,
  Cart,
  Wishlist,
} from '@/types';

export const cartApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getCart: builder.query<ApiSuccessResponse<Cart>, void>({
      query: () => '/cart',
      providesTags: ['Cart'],
    }),
    addCartItem: builder.mutation<ApiSuccessResponse<Cart>, AddCartItemRequest>({
      query: (body) => ({ url: '/cart/items', method: 'POST', body }),
      invalidatesTags: ['Cart'],
    }),
    updateCartItem: builder.mutation<
      ApiSuccessResponse<Cart>,
      { sku: string; quantity: number }
    >({
      query: ({ sku, quantity }) => ({
        url: `/cart/items/${encodeURIComponent(sku)}`,
        method: 'PATCH',
        body: { quantity },
      }),
      invalidatesTags: ['Cart'],
    }),
    removeCartItem: builder.mutation<ApiSuccessResponse<Cart>, string>({
      query: (sku) => ({ url: `/cart/items/${encodeURIComponent(sku)}`, method: 'DELETE' }),
      invalidatesTags: ['Cart'],
    }),
    getWishlist: builder.query<ApiSuccessResponse<Wishlist>, void>({
      query: () => '/wishlist',
      providesTags: ['Wishlist'],
    }),
    addWishlistItem: builder.mutation<ApiSuccessResponse<Wishlist>, { productId: string }>({
      query: (body) => ({ url: '/wishlist/products', method: 'POST', body }),
      invalidatesTags: ['Wishlist'],
    }),
  }),
});

export const {
  useGetCartQuery,
  useAddCartItemMutation,
  useUpdateCartItemMutation,
  useRemoveCartItemMutation,
  useGetWishlistQuery,
  useAddWishlistItemMutation,
} = cartApi;
