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
import type { BuyerQuotation, QuotationThreadMessage, ReorderLine } from '@/types/quotation';
import type { UploadedFile } from '@/types';

type Ok<T> = ApiSuccessResponse<T>;
const quotationTag = (id: string) => [{ type: 'Quotations' as const, id }, 'Quotations' as const];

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
    getMyQuotations: builder.query<ApiSuccessResponse<{ data: BuyerQuotation[]; total: number }>, void>({
      query: () => '/quotations/my?limit=50',
      providesTags: ['Quotations'],
    }),
    getMyQuotation: builder.query<Ok<BuyerQuotation>, string>({
      query: (id) => `/quotations/${id}`,
      providesTags: (_result, _error, id) => quotationTag(id),
    }),
    counterQuotation: builder.mutation<
      Ok<{ quotation: BuyerQuotation; version: number }>,
      { id: string; lines: Array<{ lineId: string; quantity?: number; targetPrice?: number | null }>; note?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/quotations/${id}/counter`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => quotationTag(id),
    }),
    acceptQuotation: builder.mutation<Ok<BuyerQuotation>, { id: string; version: number }>({
      query: ({ id, version }) => ({ url: `/quotations/${id}/accept`, method: 'POST', body: { version } }),
      invalidatesTags: (_result, _error, { id }) => quotationTag(id),
    }),
    declineQuotation: builder.mutation<Ok<BuyerQuotation>, { id: string; reason?: string }>({
      query: ({ id, reason }) => ({ url: `/quotations/${id}/decline`, method: 'POST', body: { reason } }),
      invalidatesTags: (_result, _error, { id }) => quotationTag(id),
    }),
    getQuotationThread: builder.query<Ok<QuotationThreadMessage[]>, string>({
      query: (id) => `/quotations/${id}/messages`,
      providesTags: (_result, _error, id) => [{ type: 'QuotationMessages', id }],
    }),
    postQuotationMessage: builder.mutation<Ok<QuotationThreadMessage>, { id: string; body?: string; attachments?: UploadedFile[] }>({
      query: ({ id, ...body }) => ({ url: `/quotations/${id}/messages`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'QuotationMessages', id }],
    }),
    decideProof: builder.mutation<Ok<BuyerQuotation>, { id: string; proofId: string; decision: 'approve' | 'changes'; note?: string }>({
      query: ({ id, proofId, ...body }) => ({ url: `/quotations/${id}/proofs/${proofId}/decision`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => quotationTag(id),
    }),
    requestSamples: builder.mutation<Ok<BuyerQuotation>, { id: string; lines: Array<{ lineId: string; quantity: number }>; note?: string }>({
      query: ({ id, ...body }) => ({ url: `/quotations/${id}/samples`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => quotationTag(id),
    }),
    sampleStep: builder.mutation<
      Ok<BuyerQuotation>,
      { id: string; sampleId: string; action: 'confirm' | 'feedback' | 'cancel'; feedback?: string; approved?: boolean; reason?: string }
    >({
      query: ({ id, sampleId, ...body }) => ({ url: `/quotations/${id}/samples/${sampleId}`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => quotationTag(id),
    }),
    getReorderLines: builder.query<Ok<{ quotationNumber: string; lines: ReorderLine[] }>, string>({
      query: (id) => `/quotations/${id}/reorder`,
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useGetAppSettingsQuery,
  useGetTemplatesQuery,
  useCreateQuotationMutation,
  useGetMyQuotationsQuery,
  useGetMyQuotationQuery,
  useCounterQuotationMutation,
  useAcceptQuotationMutation,
  useDeclineQuotationMutation,
  useGetQuotationThreadQuery,
  usePostQuotationMessageMutation,
  useDecideProofMutation,
  useRequestSamplesMutation,
  useSampleStepMutation,
  useLazyGetReorderLinesQuery,
  useGetPortsQuery,
  useGetImportRatesQuery,
} = commerceApi;
