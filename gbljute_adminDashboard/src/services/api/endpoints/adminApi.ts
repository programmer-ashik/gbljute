import { apiSlice } from '../apiSlice';
import type {
  AbandonedCart,
  AbandonedCartsQueryParams,
  AddOrderNoteRequest,
  AdjustOrderRequest,
  AdjustStockRequest,
  AdminCartsQueryParams,
  AdminOrdersQueryParams,
  AdminWishlistsQueryParams,
  ApiSuccessResponse,
  Cart,
  CartStats,
  CustomerProfile,
  DashboardStats,
  NotifyCustomerRequest,
  Order,
  OrderStats,
  PaginatedResponse,
  RefundOrderRequest,
  Review,
  ReviewsQueryParams,
  StockHistoryEntry,
  UpdateOrderAddressRequest,
  UpdateOrderFulfillmentRequest,
  UpdateOrderStatusRequest,
  UpdateOrderTrackingRequest,
  UpdatePaymentStatusRequest,
  UpdateUserRoleRequest,
  User,
  Wishlist,
} from '@/types';

const buildAdminOrdersQuery = (params: AdminOrdersQueryParams = {}): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.search) searchParams.set('search', params.search);
  if (params.status) searchParams.set('status', params.status);
  if (params.paymentStatus) searchParams.set('paymentStatus', params.paymentStatus);
  if (params.paymentMethod) searchParams.set('paymentMethod', params.paymentMethod);
  if (params.country) searchParams.set('country', params.country);
  if (params.carrier) searchParams.set('carrier', params.carrier);
  if (params.from) searchParams.set('from', params.from);
  if (params.to) searchParams.set('to', params.to);
  if (params.preset) searchParams.set('preset', params.preset);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

const orderMutationTags = (id: string) => [
  { type: 'Order' as const, id },
  { type: 'Orders' as const, id: 'LIST' },
  'Dashboard' as const,
];

export const adminApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getDashboard: builder.query<ApiSuccessResponse<DashboardStats>, void>({
      query: () => '/admin/dashboard',
      providesTags: ['Dashboard'],
    }),
    updateUserRole: builder.mutation<
      ApiSuccessResponse<User>,
      { id: string; body: UpdateUserRoleRequest }
    >({
      query: ({ id, body }) => ({
        url: `/admin/users/${id}/role`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'User', id },
        { type: 'Users', id: 'LIST' },
      ],
    }),
    updateOrderStatus: builder.mutation<
      ApiSuccessResponse<Order>,
      { id: string; body: UpdateOrderStatusRequest }
    >({
      query: ({ id, body }) => ({
        url: `/admin/orders/${id}/status`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Order', id },
        { type: 'Orders', id: 'LIST' },
        'Dashboard',
      ],
    }),
    updatePaymentStatus: builder.mutation<
      ApiSuccessResponse<Order>,
      { id: string; body: UpdatePaymentStatusRequest }
    >({
      query: ({ id, body }) => ({
        url: `/admin/orders/${id}/payment`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => orderMutationTags(id),
    }),
    getAdminOrders: builder.query<
      ApiSuccessResponse<PaginatedResponse<Order>>,
      AdminOrdersQueryParams | void
    >({
      query: (params = {}) => `/admin/orders${buildAdminOrdersQuery(params ?? {})}`,
      providesTags: (result) =>
        result
          ? [
              ...result.data.data.map(({ _id }) => ({ type: 'Order' as const, id: _id })),
              { type: 'Orders', id: 'LIST' },
            ]
          : [{ type: 'Orders', id: 'LIST' }],
    }),
    getOrderStats: builder.query<ApiSuccessResponse<OrderStats>, void>({
      query: () => '/admin/orders/stats',
      providesTags: [{ type: 'Orders', id: 'LIST' }, 'Dashboard'],
    }),
    getAdminOrderById: builder.query<ApiSuccessResponse<Order>, string>({
      query: (id) => `/admin/orders/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Order', id }],
    }),
    updateOrderTracking: builder.mutation<
      ApiSuccessResponse<Order>,
      { id: string; body: UpdateOrderTrackingRequest }
    >({
      query: ({ id, body }) => ({
        url: `/admin/orders/${id}/tracking`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => orderMutationTags(id),
    }),
    updateOrderAddress: builder.mutation<
      ApiSuccessResponse<Order>,
      { id: string; body: UpdateOrderAddressRequest }
    >({
      query: ({ id, body }) => ({
        url: `/admin/orders/${id}/address`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => orderMutationTags(id),
    }),
    updateOrderFulfillment: builder.mutation<
      ApiSuccessResponse<Order>,
      { id: string; body: UpdateOrderFulfillmentRequest }
    >({
      query: ({ id, body }) => ({
        url: `/admin/orders/${id}/fulfillment`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => orderMutationTags(id),
    }),
    addOrderNote: builder.mutation<ApiSuccessResponse<Order>, { id: string; body: AddOrderNoteRequest }>({
      query: ({ id, body }) => ({
        url: `/admin/orders/${id}/notes`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => orderMutationTags(id),
    }),
    notifyCustomer: builder.mutation<
      ApiSuccessResponse<{ order: Order; sent: boolean }>,
      { id: string; body: NotifyCustomerRequest }
    >({
      query: ({ id, body }) => ({
        url: `/admin/orders/${id}/notify`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => orderMutationTags(id),
    }),
    adjustOrder: builder.mutation<ApiSuccessResponse<Order>, { id: string; body: AdjustOrderRequest }>({
      query: ({ id, body }) => ({
        url: `/admin/orders/${id}/adjust`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => orderMutationTags(id),
    }),
    refundOrder: builder.mutation<ApiSuccessResponse<Order>, { id: string; body: RefundOrderRequest }>({
      query: ({ id, body }) => ({
        url: `/admin/orders/${id}/refund`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => orderMutationTags(id),
    }),
    adjustStock: builder.mutation<
      ApiSuccessResponse<StockHistoryEntry>,
      AdjustStockRequest
    >({
      query: (body) => ({
        url: '/admin/stock',
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { productId }) => [
        'Stock',
        'Products',
        'Dashboard',
        { type: 'Product', id: productId },
        { type: 'Products', id: 'LIST' },
      ],
    }),
    getStockHistory: builder.query<
      ApiSuccessResponse<PaginatedResponse<StockHistoryEntry>>,
      { productId: string; page?: number; limit?: number }
    >({
      query: ({ productId, page = 1, limit = 20 }) =>
        `/admin/stock/${productId}?page=${page}&limit=${limit}`,
      providesTags: ['Stock'],
    }),
    getAbandonedCarts: builder.query<
      ApiSuccessResponse<AbandonedCart[]>,
      AbandonedCartsQueryParams | void
    >({
      query: ({ hours = 6 } = {}) => `/admin/abandoned-carts?hours=${hours}`,
      providesTags: ['AbandonedCart'],
    }),
    processAbandonedCarts: builder.mutation<
      ApiSuccessResponse<{ processed: number }>,
      AbandonedCartsQueryParams | void
    >({
      query: ({ hours = 6 } = {}) => ({
        url: `/admin/abandoned-carts/process?hours=${hours}`,
        method: 'POST',
      }),
      invalidatesTags: ['AbandonedCart', 'Cart', 'Dashboard'],
    }),
    getCartStats: builder.query<ApiSuccessResponse<CartStats>, void>({
      query: () => '/admin/carts/stats',
      providesTags: ['Cart', 'AbandonedCart', 'Dashboard'],
    }),
    getAdminCarts: builder.query<
      ApiSuccessResponse<PaginatedResponse<Cart>>,
      AdminCartsQueryParams | void
    >({
      query: (params = {}) => {
        const searchParams = new URLSearchParams();
        const query = params ?? {};
        if (query.page) searchParams.set('page', String(query.page));
        if (query.limit) searchParams.set('limit', String(query.limit));
        if (query.search) searchParams.set('search', query.search);
        if (query.status && query.status !== 'all') searchParams.set('status', query.status);
        if (query.hours) searchParams.set('hours', String(query.hours));
        const suffix = searchParams.toString();
        return `/admin/carts${suffix ? `?${suffix}` : ''}`;
      },
      providesTags: (result) =>
        result
          ? [
              ...result.data.data.map(({ _id }) => ({ type: 'Cart' as const, id: _id })),
              { type: 'Cart', id: 'LIST' },
            ]
          : [{ type: 'Cart', id: 'LIST' }],
    }),
    remindCart: builder.mutation<
      ApiSuccessResponse<{ sent: boolean; cart: Cart | null }>,
      { id: string; reminder?: 1 | 2 }
    >({
      query: ({ id, reminder = 1 }) => ({
        url: `/admin/carts/${id}/remind`,
        method: 'POST',
        body: { reminder },
      }),
      invalidatesTags: ['Cart', 'AbandonedCart', 'Dashboard'],
    }),
    getAdminWishlists: builder.query<
      ApiSuccessResponse<PaginatedResponse<Wishlist>>,
      AdminWishlistsQueryParams | void
    >({
      query: (params = {}) => {
        const searchParams = new URLSearchParams();
        const query = params ?? {};
        if (query.page) searchParams.set('page', String(query.page));
        if (query.limit) searchParams.set('limit', String(query.limit));
        if (query.search) searchParams.set('search', query.search);
        const suffix = searchParams.toString();
        return `/admin/wishlists${suffix ? `?${suffix}` : ''}`;
      },
      providesTags: [{ type: 'Wishlist', id: 'LIST' }],
    }),
    getAdminReviews: builder.query<
      ApiSuccessResponse<PaginatedResponse<Review>>,
      ReviewsQueryParams | void
    >({
      query: (params = {}) => {
        const searchParams = new URLSearchParams();
        const query = params ?? {};
        if (query.page) searchParams.set('page', String(query.page));
        if (query.limit) searchParams.set('limit', String(query.limit));
        if (query.search) searchParams.set('search', query.search);
        if (query.productId) searchParams.set('productId', query.productId);
        if (query.rating) searchParams.set('rating', String(query.rating));
        const suffix = searchParams.toString();
        return `/admin/reviews${suffix ? `?${suffix}` : ''}`;
      },
      providesTags: (result) =>
        result
          ? [
              ...result.data.data.map(({ _id }) => ({ type: 'Review' as const, id: _id })),
              { type: 'Review', id: 'LIST' },
            ]
          : [{ type: 'Review', id: 'LIST' }],
    }),
    deleteAdminReview: builder.mutation<ApiSuccessResponse<{ deleted: boolean }>, string>({
      query: (id) => ({
        url: `/admin/reviews/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'Review', id: 'LIST' }, 'Dashboard'],
    }),
    getCustomerProfile: builder.query<ApiSuccessResponse<CustomerProfile>, string>({
      query: (id) => `/admin/customers/${id}`,
      providesTags: (_result, _error, id) => [
        { type: 'Customer', id },
        { type: 'User', id },
      ],
    }),
  }),
});

export const {
  useGetDashboardQuery,
  useUpdateUserRoleMutation,
  useUpdateOrderStatusMutation,
  useUpdatePaymentStatusMutation,
  useGetAdminOrdersQuery,
  useGetOrderStatsQuery,
  useGetAdminOrderByIdQuery,
  useUpdateOrderTrackingMutation,
  useUpdateOrderAddressMutation,
  useUpdateOrderFulfillmentMutation,
  useAddOrderNoteMutation,
  useNotifyCustomerMutation,
  useAdjustOrderMutation,
  useRefundOrderMutation,
  useAdjustStockMutation,
  useGetStockHistoryQuery,
  useGetAbandonedCartsQuery,
  useProcessAbandonedCartsMutation,
  useGetCartStatsQuery,
  useGetAdminCartsQuery,
  useRemindCartMutation,
  useGetAdminWishlistsQuery,
  useGetAdminReviewsQuery,
  useDeleteAdminReviewMutation,
  useGetCustomerProfileQuery,
} = adminApi;
