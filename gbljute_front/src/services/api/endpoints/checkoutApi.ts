import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  CreateOrderRequest,
  CurrencyCode,
  Order,
  PaginatedResponse,
  PaymentIntentResponse,
  WholesaleInquiryRequest,
} from '@/types';

export const checkoutApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    createOrder: builder.mutation<ApiSuccessResponse<Order>, CreateOrderRequest>({
      query: (body) => ({ url: '/orders', method: 'POST', body }),
      invalidatesTags: ['Orders', 'Cart'],
    }),
    getOrders: builder.query<ApiSuccessResponse<PaginatedResponse<Order>>, void>({
      query: () => '/orders',
      providesTags: ['Orders'],
    }),
    createPaymentIntent: builder.mutation<
      ApiSuccessResponse<PaymentIntentResponse>,
      { currency: CurrencyCode }
    >({
      query: (body) => ({ url: '/payments/intent', method: 'POST', body }),
    }),
    sendWholesaleInquiry: builder.mutation<
      ApiSuccessResponse<unknown>,
      WholesaleInquiryRequest
    >({
      query: (body) => ({ url: '/wholesale/inquiries', method: 'POST', body }),
    }),
  }),
});

export const {
  useCreateOrderMutation,
  useGetOrdersQuery,
  useCreatePaymentIntentMutation,
  useSendWholesaleInquiryMutation,
} = checkoutApi;
