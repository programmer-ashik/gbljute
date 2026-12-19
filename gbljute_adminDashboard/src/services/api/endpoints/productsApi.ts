import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  CreateProductRequest,
  PaginatedResponse,
  PreferredLanguage,
  Product,
  ProductsQueryParams,
  SearchProductsQueryParams,
  UpdateProductRequest,
} from '@/types';

export type DiscountType = 'percentage' | 'flat' | 'none';

export interface CatalogProductsQueryParams {
  page?: number;
  limit?: number;
  lang?: PreferredLanguage;
}

export interface DiscountPayload {
  type: DiscountType;
  value?: number;
  isActive?: boolean;
  startDate?: string;
  endDate?: string;
}

export interface ToggleNewArrivalRequest {
  id: string;
  isNewArrival?: boolean;
}

export interface BulkToggleNewArrivalRequest {
  ids: string[];
  isNewArrival: boolean;
}

export interface ApplyProductDiscountRequest {
  id: string;
  body: DiscountPayload;
}

export interface ApplyBulkDiscountRequest extends DiscountPayload {
  ids: string[];
}

const buildCatalogQuery = (params: CatalogProductsQueryParams = {}): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.lang) searchParams.set('lang', params.lang);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

const productListTags = (result: ApiSuccessResponse<PaginatedResponse<Product>> | undefined) =>
  result
    ? [
        ...result.data.data.map(({ _id }) => ({
          type: 'Product' as const,
          id: _id,
        })),
        { type: 'Products' as const, id: 'LIST' },
      ]
    : [{ type: 'Products' as const, id: 'LIST' }];

const productMutationTags = (id: string) => [
  { type: 'Product' as const, id },
  { type: 'Products' as const, id: 'LIST' },
];

const buildProductQuery = (params: ProductsQueryParams): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.category) searchParams.set('category', params.category);
  if (params.subcategory) searchParams.set('subcategory', params.subcategory);
  if (params.search) searchParams.set('search', params.search);
  if (params.minPrice !== undefined) searchParams.set('minPrice', String(params.minPrice));
  if (params.maxPrice !== undefined) searchParams.set('maxPrice', String(params.maxPrice));
  if (params.isActive !== undefined) searchParams.set('isActive', String(params.isActive));
  if (params.includeInactive !== undefined)
    searchParams.set('includeInactive', String(params.includeInactive));
  if (params.lang) searchParams.set('lang', params.lang);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

export const productApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    importProductCsv: builder.mutation<ApiSuccessResponse<{ row: number; status: string; message?: string }[]>, { csv: string; apply: boolean }>({
      query: body => ({ url: '/products/import-csv', method: 'POST', body }),
      invalidatesTags: (_result, _error, arg) => arg.apply ? [{ type: 'Products', id: 'LIST' }, 'Categories', 'Dashboard'] : [],
    }),
    /** POST /products/import-rows: Excel import. Validates first; apply creates drafts. */
    importProductRows: builder.mutation<
      ApiSuccessResponse<{ row: number; rows: number[]; product: string; status: string; message?: string }[]>,
      { rows: { row: number; values: Record<string, string> }[]; apply: boolean }
    >({
      query: body => ({ url: '/products/import-rows', method: 'POST', body }),
      invalidatesTags: (_result, _error, arg) => arg.apply ? [{ type: 'Products', id: 'LIST' }, 'Categories', 'Dashboard'] : [],
    }),
    /** GET /products */
    getProducts: builder.query<
      ApiSuccessResponse<PaginatedResponse<Product>>,
      ProductsQueryParams | void
    >({
      query: (params = {}) => `/products${buildProductQuery(params ?? {})}`,
      providesTags: (result) =>
        result
          ? [
              ...result.data.data.map(({ _id }) => ({
                type: 'Product' as const,
                id: _id,
              })),
              { type: 'Products', id: 'LIST' },
            ]
          : [{ type: 'Products', id: 'LIST' }],
    }),

    /** GET /products/search */
    searchProducts: builder.query<
      ApiSuccessResponse<PaginatedResponse<Product>>,
      SearchProductsQueryParams
    >({
      query: ({ search, ...params }) => {
        const searchParams = new URLSearchParams({ search });
        if (params.page) searchParams.set('page', String(params.page));
        if (params.limit) searchParams.set('limit', String(params.limit));
        if (params.category) searchParams.set('category', params.category);
        if (params.subcategory) searchParams.set('subcategory', params.subcategory);
        if (params.minPrice !== undefined)
          searchParams.set('minPrice', String(params.minPrice));
        if (params.maxPrice !== undefined)
          searchParams.set('maxPrice', String(params.maxPrice));
        if (params.isActive !== undefined) searchParams.set('isActive', String(params.isActive));
        if (params.includeInactive !== undefined)
          searchParams.set('includeInactive', String(params.includeInactive));
        if (params.lang) searchParams.set('lang', params.lang);
        return `/products/search?${searchParams.toString()}`;
      },
      providesTags: [{ type: 'Products', id: 'LIST' }],
    }),

    /** GET /products/:id */
    getProductById: builder.query<
      ApiSuccessResponse<Product>,
      { id: string; lang?: string }
    >({
      query: ({ id, lang }) =>
        lang ? `/products/${id}?lang=${lang}` : `/products/${id}`,
      providesTags: (_result, _error, { id }) => [{ type: 'Product', id }],
    }),

    /** POST /products */
    createProduct: builder.mutation<
      ApiSuccessResponse<Product>,
      CreateProductRequest
    >({
      query: (body) => ({
        url: '/products',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Products', id: 'LIST' }, 'Categories', 'Dashboard'],
    }),

    /** PATCH /products/:id */
    updateProduct: builder.mutation<
      ApiSuccessResponse<Product>,
      { id: string; body: UpdateProductRequest }
    >({
      query: ({ id, body }) => ({
        url: `/products/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Product', id },
        { type: 'Products', id: 'LIST' }, 'Categories',
      ],
    }),

    /** DELETE /products/:id */
    deleteProduct: builder.mutation<void, string>({
      query: (id) => ({
        url: `/products/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'Products', id: 'LIST' }, 'Categories', 'Dashboard'],
    }),

    /** GET /products/best-sellers */
    getBestSellingProducts: builder.query<
      ApiSuccessResponse<PaginatedResponse<Product>>,
      CatalogProductsQueryParams | void
    >({
      query: (params = {}) => `/products/best-sellers${buildCatalogQuery(params ?? {})}`,
      providesTags: productListTags,
    }),

    /** GET /products/new-arrivals */
    getNewArrivalProducts: builder.query<
      ApiSuccessResponse<PaginatedResponse<Product>>,
      CatalogProductsQueryParams | void
    >({
      query: (params = {}) => `/products/new-arrivals${buildCatalogQuery(params ?? {})}`,
      providesTags: productListTags,
    }),

    /** PATCH /products/:id/toggle-new-arrival */
    toggleNewArrival: builder.mutation<ApiSuccessResponse<Product>, ToggleNewArrivalRequest>({
      query: ({ id, isNewArrival }) => ({
        url: `/products/${id}/toggle-new-arrival`,
        method: 'PATCH',
        body: isNewArrival === undefined ? {} : { isNewArrival },
      }),
      invalidatesTags: (_result, _error, { id }) => productMutationTags(id),
    }),

    /** PATCH /products/bulk-toggle-new-arrival */
    bulkToggleNewArrival: builder.mutation<
      ApiSuccessResponse<Product[]>,
      BulkToggleNewArrivalRequest
    >({
      query: (body) => ({
        url: '/products/bulk-toggle-new-arrival',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: [{ type: 'Products', id: 'LIST' }],
    }),

    /** PATCH /products/:id/discount */
    applyProductDiscount: builder.mutation<
      ApiSuccessResponse<Product>,
      ApplyProductDiscountRequest
    >({
      query: ({ id, body }) => ({
        url: `/products/${id}/discount`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => productMutationTags(id),
    }),

    /** PATCH /products/bulk-discount */
    applyBulkDiscount: builder.mutation<ApiSuccessResponse<Product[]>, ApplyBulkDiscountRequest>({
      query: (body) => ({
        url: '/products/bulk-discount',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: [{ type: 'Products', id: 'LIST' }],
    }),
  }),
});

export const {
  useGetProductsQuery,
  useSearchProductsQuery,
  useGetProductByIdQuery,
  useLazyGetProductByIdQuery,
  useImportProductCsvMutation,
  useImportProductRowsMutation,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useGetBestSellingProductsQuery,
  useGetNewArrivalProductsQuery,
  useToggleNewArrivalMutation,
  useBulkToggleNewArrivalMutation,
  useApplyProductDiscountMutation,
  useApplyBulkDiscountMutation,
} = productApi;

/** @deprecated Use productApi exports */
export const productsApi = productApi;
