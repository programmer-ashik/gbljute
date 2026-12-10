import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  CreateOrderRequest,
  Order,
  OrdersQueryParams,
  PaginatedResponse,
} from '@/types';

export const ordersApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getOrders: builder.query<
      ApiSuccessResponse<PaginatedResponse<Order>>,
      OrdersQueryParams | void
    >({
      query: ({ page = 1, limit = 10 } = {}) =>
        `/orders?page=${page}&limit=${limit}`,
      providesTags: (result) =>
        result
          ? [
              ...result.data.data.map(({ _id }) => ({
                type: 'Order' as const,
                id: _id,
              })),
              { type: 'Orders', id: 'LIST' },
            ]
          : [{ type: 'Orders', id: 'LIST' }],
    }),
    getOrderById: builder.query<ApiSuccessResponse<Order>, string>({
      query: (id) => `/orders/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Order', id }],
    }),
    createOrder: builder.mutation<
      ApiSuccessResponse<Order>,
      CreateOrderRequest
    >({
      query: (body) => ({
        url: '/orders',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Orders', id: 'LIST' }, 'Dashboard'],
    }),
  }),
});

export const {
  useGetOrdersQuery,
  useGetOrderByIdQuery,
  useCreateOrderMutation,
} = ordersApi;
