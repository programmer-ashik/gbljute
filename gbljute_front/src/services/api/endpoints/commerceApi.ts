import { apiSlice } from '../apiSlice';
import type { ApiSuccessResponse, AppSettings, DesignTemplate, QuotationItemVariant } from '@/types';

export const commerceApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getAppSettings: builder.query<ApiSuccessResponse<AppSettings>, void>({
      query: () => '/settings',
      providesTags: ['AppSettings'],
    }),
    getTemplates: builder.query<ApiSuccessResponse<DesignTemplate[]>, { category?: string } | void>({
      query: (params) =>
        params?.category ? `/templates?category=${encodeURIComponent(params.category)}` : '/templates',
      providesTags: ['Templates'],
    }),
    createQuotation: builder.mutation<
      ApiSuccessResponse<{ _id: string; quotationNumber: string }>,
      {
        client: { name: string; email: string; phone?: string; company?: string };
        items: Array<{
          product: string;
          quantity: number;
          unitType?: string;
          variant?: QuotationItemVariant;
        }>;
        notes?: string;
        designFiles?: Array<{ url: string; name?: string }>;
      }
    >({
      query: (body) => ({ url: '/quotations', method: 'POST', body }),
      invalidatesTags: ['Quotations'],
    }),
    getMyQuotations: builder.query<
      ApiSuccessResponse<{
        data: Array<{
          _id: string;
          quotationNumber: string;
          status: string;
          total: number;
          totalCbm: number;
          createdAt: string;
          pdfUrl?: string;
        }>;
        total: number;
      }>,
      void
    >({
      query: () => '/quotations/my',
      providesTags: ['Quotations'],
    }),
  }),
});

export const {
  useGetAppSettingsQuery,
  useGetTemplatesQuery,
  useCreateQuotationMutation,
  useGetMyQuotationsQuery,
} = commerceApi;
