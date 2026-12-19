import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  AppSettings,
  DesignTemplate,
  ImportCostConfig,
  DutyRate,
  PaginatedResponse,
  ImportCostMode,
  Port,
  PortInput,
  PrintOption,
  Quotation,
} from '@/types';

export const commerceApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getAppSettings: builder.query<ApiSuccessResponse<AppSettings>, void>({
      query: () => '/settings',
      providesTags: ['AppSettings'],
    }),
    updateCataloguePdfTemplate: builder.mutation<ApiSuccessResponse<AppSettings>, NonNullable<AppSettings['cataloguePdfTemplate']>>({
      query: (body) => ({ url: '/settings/catalogue-template', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    getNextItemCode: builder.query<ApiSuccessResponse<{ itemCode: string }>, string | void>({
      query: (category) =>
        category ? `/settings/item-code?category=${category}` : '/settings/item-code',
    }),
    updateBusinessMode: builder.mutation<
      ApiSuccessResponse<AppSettings>,
      { b2b: boolean; b2c: boolean }
    >({
      query: (body) => ({ url: '/settings/business', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    updatePrintOptions: builder.mutation<ApiSuccessResponse<AppSettings>, { printOptions: PrintOption[] }>({
      query: (body) => ({ url: '/settings/print-options', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    updateImportCostMode: builder.mutation<ApiSuccessResponse<AppSettings>, ImportCostMode>({
      query: (importCostMode) => ({ url: '/settings/import-cost-mode', method: 'PATCH', body: { importCostMode } }),
      invalidatesTags: ['AppSettings'],
    }),
    getPorts: builder.query<ApiSuccessResponse<Port[]>, void>({
      query: () => '/ports/all',
      providesTags: ['Ports'],
    }),
    createPort: builder.mutation<ApiSuccessResponse<Port>, PortInput>({
      query: (body) => ({ url: '/ports', method: 'POST', body }),
      invalidatesTags: ['Ports'],
    }),
    updatePort: builder.mutation<ApiSuccessResponse<Port>, { id: string; body: Partial<PortInput> }>({
      query: ({ id, body }) => ({ url: `/ports/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Ports'],
    }),
    deletePort: builder.mutation<ApiSuccessResponse<unknown>, string>({
      query: (id) => ({ url: `/ports/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Ports'],
    }),
    setQuotationLinePrice: builder.mutation<
      ApiSuccessResponse<Quotation>,
      { id: string; index: number; unitPrice: number; lineId?: string }
    >({
      query: ({ id, index, ...body }) => ({ url: `/quotations/${id}/items/${index}/price`, method: 'PATCH', body }),
      invalidatesTags: ['Quotations'],
    }),
    updatePricing: builder.mutation<
      ApiSuccessResponse<AppSettings>,
      { visibility: 'approved' | 'public' }
    >({
      query: (body) => ({ url: '/settings/pricing', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    updateContainerSettings: builder.mutation<
      ApiSuccessResponse<AppSettings>,
      Partial<AppSettings['container']>
    >({
      query: (body) => ({ url: '/settings/container', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    updateQuotationSettings: builder.mutation<
      ApiSuccessResponse<AppSettings>,
      Partial<AppSettings['quotation']>
    >({
      query: (body) => ({ url: '/settings/quotation', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    updateImportLiteSettings: builder.mutation<
      ApiSuccessResponse<AppSettings>,
      NonNullable<AppSettings['importConfig']>
    >({
      query: (body) => ({ url: '/settings/import-config', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    sendTestEmail: builder.mutation<ApiSuccessResponse<{ to: string }>, void>({
      query: () => ({ url: '/settings/email-config/test', method: 'POST' }),
    }),
    updateEmailConfig: builder.mutation<
      ApiSuccessResponse<AppSettings>,
      NonNullable<AppSettings['emailConfig']>
    >({
      query: (body) => ({ url: '/settings/email-config', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    updateFxRates: builder.mutation<
      ApiSuccessResponse<AppSettings>,
      NonNullable<AppSettings['fxRates']>
    >({
      query: (body) => ({ url: '/settings/fx-rates', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    updateQuotationPdfTemplate: builder.mutation<
      ApiSuccessResponse<AppSettings>,
      Partial<NonNullable<AppSettings['quotationPdfTemplate']>>
    >({
      query: (body) => ({ url: '/settings/quotation-template', method: 'PATCH', body }),
      invalidatesTags: ['AppSettings'],
    }),
    getImportConfig: builder.query<ApiSuccessResponse<ImportCostConfig>, void>({
      query: () => '/import',
      providesTags: ['ImportConfig'],
    }),
    updateImportConfig: builder.mutation<
      ApiSuccessResponse<ImportCostConfig>,
      Partial<ImportCostConfig>
    >({
      query: (body) => ({ url: '/import', method: 'PATCH', body }),
      invalidatesTags: ['ImportConfig'],
    }),
    upsertDutyRate: builder.mutation<ApiSuccessResponse<ImportCostConfig>, DutyRate>({
      query: (body) => ({ url: '/import/duty', method: 'POST', body }),
      invalidatesTags: ['ImportConfig'],
    }),
    deleteDutyRate: builder.mutation<ApiSuccessResponse<ImportCostConfig>, string>({
      query: (hsCode) => ({ url: `/import/duty/${encodeURIComponent(hsCode)}`, method: 'DELETE' }),
      invalidatesTags: ['ImportConfig'],
    }),
    getTemplates: builder.query<
      ApiSuccessResponse<DesignTemplate[]>,
      { includeInactive?: boolean; category?: string } | void
    >({
      query: (params) => {
        const search = new URLSearchParams();
        if (params?.includeInactive) search.set('includeInactive', 'true');
        if (params?.category) search.set('category', params.category);
        const q = search.toString();
        return q ? `/templates?${q}` : '/templates';
      },
      providesTags: ['Templates'],
    }),
    createTemplate: builder.mutation<ApiSuccessResponse<DesignTemplate>, Partial<DesignTemplate>>({
      query: (body) => ({ url: '/templates', method: 'POST', body }),
      invalidatesTags: ['Templates'],
    }),
    updateTemplate: builder.mutation<
      ApiSuccessResponse<DesignTemplate>,
      { id: string; body: Partial<DesignTemplate> }
    >({
      query: ({ id, body }) => ({ url: `/templates/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Templates'],
    }),
    deleteTemplate: builder.mutation<{ success: boolean }, string>({
      query: (id) => ({ url: `/templates/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Templates'],
    }),
    getQuotations: builder.query<
      ApiSuccessResponse<PaginatedResponse<Quotation>>,
      { page?: number; limit?: number; status?: string; search?: string } | void
    >({
      query: (params) => {
        const search = new URLSearchParams();
        if (params?.page) search.set('page', String(params.page));
        if (params?.limit) search.set('limit', String(params.limit));
        if (params?.status) search.set('status', params.status);
        if (params?.search) search.set('search', params.search);
        const q = search.toString();
        return q ? `/quotations?${q}` : '/quotations';
      },
      providesTags: ['Quotations'],
    }),
    createQuotation: builder.mutation<
      ApiSuccessResponse<Quotation>,
      {
        client: Quotation['client'];
        items: Array<{ product: string; quantity: number; unitType?: string; unitPrice?: number }>;
        notes?: string;
        status?: 'draft' | 'pending';
      }
    >({
      query: (body) => ({ url: '/quotations', method: 'POST', body }),
      invalidatesTags: ['Quotations'],
    }),
    updateQuotation: builder.mutation<
      ApiSuccessResponse<Quotation>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/quotations/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Quotations'],
    }),
    updateQuotationStatus: builder.mutation<
      ApiSuccessResponse<Quotation>,
      { id: string; status: string }
    >({
      query: ({ id, status }) => ({
        url: `/quotations/${id}/status`,
        method: 'PATCH',
        body: { status },
      }),
      invalidatesTags: ['Quotations'],
    }),
    sendQuotation: builder.mutation<ApiSuccessResponse<Quotation>, { id: string; message?: string }>({
      query: ({ id, message }) => ({
        url: `/quotations/${id}/send`,
        method: 'POST',
        body: { message },
      }),
      invalidatesTags: ['Quotations'],
    }),
  }),
});

export const {
  useGetAppSettingsQuery,
  useUpdateCataloguePdfTemplateMutation,
  useLazyGetNextItemCodeQuery,
  useUpdateBusinessModeMutation,
  useUpdatePricingMutation,
  useUpdatePrintOptionsMutation,
  useUpdateImportCostModeMutation,
  useGetPortsQuery,
  useCreatePortMutation,
  useUpdatePortMutation,
  useDeletePortMutation,
  useSetQuotationLinePriceMutation,
  useUpdateContainerSettingsMutation,
  useUpdateQuotationSettingsMutation,
  useUpdateImportLiteSettingsMutation,
  useUpdateEmailConfigMutation,
  useSendTestEmailMutation,
  useUpdateFxRatesMutation,
  useUpdateQuotationPdfTemplateMutation,
  useGetImportConfigQuery,
  useUpdateImportConfigMutation,
  useUpsertDutyRateMutation,
  useDeleteDutyRateMutation,
  useGetTemplatesQuery,
  useCreateTemplateMutation,
  useUpdateTemplateMutation,
  useDeleteTemplateMutation,
  useGetQuotationsQuery,
  useCreateQuotationMutation,
  useUpdateQuotationMutation,
  useUpdateQuotationStatusMutation,
  useSendQuotationMutation,
} = commerceApi;
