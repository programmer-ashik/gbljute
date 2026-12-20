import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  PaginatedResponse,
  PriceRequest,
  PriceRequestInput,
  PriceRequestProductOption,
  PriceRequestStatus,
  PriceRequestSummary,
  Supplier,
  SupplierInput,
} from '@/types';

export const sourcingApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getSuppliers: builder.query<ApiSuccessResponse<Supplier[]>, void>({
      query: () => '/suppliers',
      providesTags: ['Suppliers'],
    }),
    createSupplier: builder.mutation<ApiSuccessResponse<Supplier>, SupplierInput>({
      query: (body) => ({ url: '/suppliers', method: 'POST', body }),
      invalidatesTags: ['Suppliers'],
    }),
    updateSupplier: builder.mutation<ApiSuccessResponse<Supplier>, { id: string; body: Partial<SupplierInput> }>({
      query: ({ id, body }) => ({ url: `/suppliers/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Suppliers', 'PriceRequests'],
    }),
    deleteSupplier: builder.mutation<ApiSuccessResponse<unknown>, string>({
      query: (id) => ({ url: `/suppliers/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Suppliers'],
    }),
    getPriceRequests: builder.query<
      ApiSuccessResponse<PaginatedResponse<PriceRequestSummary>>,
      { page: number; limit: number; status?: PriceRequestStatus; search?: string }
    >({
      query: (params) => ({ url: '/price-requests', params }),
      providesTags: ['PriceRequests'],
    }),
    getPriceRequest: builder.query<ApiSuccessResponse<PriceRequest>, string>({
      query: (id) => `/price-requests/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'PriceRequests', id }],
    }),
    getPriceRequestProductOptions: builder.query<
      ApiSuccessResponse<PriceRequestProductOption[]>,
      { search?: string; category?: string }
    >({
      query: (params) => ({ url: '/price-requests/product-options', params: { ...params, limit: 60 } }),
    }),
    createPriceRequest: builder.mutation<ApiSuccessResponse<PriceRequest>, PriceRequestInput>({
      query: (body) => ({ url: '/price-requests', method: 'POST', body }),
      invalidatesTags: ['PriceRequests'],
    }),
    updatePriceRequest: builder.mutation<ApiSuccessResponse<PriceRequest>, { id: string; body: Partial<PriceRequestInput> }>({
      query: ({ id, body }) => ({ url: `/price-requests/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_result, _error, { id }) => ['PriceRequests', { type: 'PriceRequests', id }],
    }),
    setPriceRequestStatus: builder.mutation<ApiSuccessResponse<PriceRequest>, { id: string; status: PriceRequestStatus }>({
      query: ({ id, status }) => ({ url: `/price-requests/${id}/status`, method: 'PATCH', body: { status } }),
      invalidatesTags: (_result, _error, { id }) => ['PriceRequests', { type: 'PriceRequests', id }],
    }),
    deletePriceRequest: builder.mutation<ApiSuccessResponse<unknown>, string>({
      query: (id) => ({ url: `/price-requests/${id}`, method: 'DELETE' }),
      invalidatesTags: ['PriceRequests'],
    }),
  }),
});

export const {
  useGetSuppliersQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useDeleteSupplierMutation,
  useGetPriceRequestsQuery,
  useGetPriceRequestQuery,
  useGetPriceRequestProductOptionsQuery,
  useCreatePriceRequestMutation,
  useUpdatePriceRequestMutation,
  useSetPriceRequestStatusMutation,
  useDeletePriceRequestMutation,
} = sourcingApi;
