import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  AppSettings,
  ContainerPlan,
  CustomSpec,
  DesignTemplate,
  PublicImportRates,
  PublicPort,
  QuotationItemVariant,
} from '@/types';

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
          customSpec?: CustomSpec;
          cartonKey?: string;
        }>;
        notes?: string;
        designFiles?: Array<{ url: string; name?: string }>;
        loadingPort?: string;
        containerPlan?: ContainerPlan;
      }
    >({
      query: (body) => ({ url: '/quotations', method: 'POST', body }),
      invalidatesTags: ['Quotations'],
    }),
    /** Active loading ports; charge amounts only for visitors who may see prices. */
    getPorts: builder.query<ApiSuccessResponse<PublicPort[]>, void>({
      query: () => '/ports',
    }),
    /** The cost rule, and the admin's reviewed rates when "Use my rates" is on. */
    getImportRates: builder.query<ApiSuccessResponse<PublicImportRates>, void>({
      query: () => '/import/rates',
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
  useGetPortsQuery,
  useGetImportRatesQuery,
} = commerceApi;
