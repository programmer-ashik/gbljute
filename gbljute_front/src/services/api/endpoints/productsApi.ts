import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  PaginatedResponse,
  Product,
  ProductsQueryParams,
} from '@/types';

const toQuery = (params: ProductsQueryParams = {}): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.category) searchParams.set('category', params.category);
  if (params.subcategory) searchParams.set('subcategory', params.subcategory);
  if (params.search) searchParams.set('search', params.search);
  if (params.itemCode) searchParams.set('itemCode', params.itemCode);
  if (params.minPrice != null) searchParams.set('minPrice', String(params.minPrice));
  if (params.maxPrice != null) searchParams.set('maxPrice', String(params.maxPrice));
  if (params.discountActive) searchParams.set('discountActive', 'true');
  if (params.isCustomizable) searchParams.set('isCustomizable', 'true');
  if (params.lang) searchParams.set('lang', params.lang);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

export const productsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getProducts: builder.query<
      ApiSuccessResponse<PaginatedResponse<Product>>,
      ProductsQueryParams | void
    >({
      query: (params) => `/products${toQuery(params ?? {})}`,
      providesTags: (result) =>
        result
          ? [
              ...result.data.data.map(({ _id }) => ({ type: 'Product' as const, id: _id })),
              { type: 'Products', id: 'LIST' },
            ]
          : [{ type: 'Products', id: 'LIST' }],
    }),
    getNewArrivals: builder.query<
      ApiSuccessResponse<PaginatedResponse<Product>>,
      { limit?: number; lang?: string } | void
    >({
      query: (params) => {
        const search = new URLSearchParams();
        search.set('limit', String(params?.limit ?? 8));
        if (params?.lang) search.set('lang', params.lang);
        return `/products/new-arrivals?${search.toString()}`;
      },
      providesTags: [{ type: 'Products', id: 'NEW' }],
    }),
    getBestSellers: builder.query<
      ApiSuccessResponse<PaginatedResponse<Product>>,
      { limit?: number; lang?: string } | void
    >({
      query: (params) => {
        const search = new URLSearchParams();
        search.set('limit', String(params?.limit ?? 8));
        if (params?.lang) search.set('lang', params.lang);
        return `/products/best-sellers?${search.toString()}`;
      },
      providesTags: [{ type: 'Products', id: 'BEST' }],
    }),
    getProductById: builder.query<
      ApiSuccessResponse<Product>,
      { id: string; lang?: string }
    >({
      query: ({ id, lang }) =>
        lang ? `/products/${id}?lang=${lang}` : `/products/${id}`,
      providesTags: (_result, _error, { id }) => [{ type: 'Product', id }],
    }),
    getProductBySlug: builder.query<
      ApiSuccessResponse<Product>,
      { slug: string; lang?: string }
    >({
      query: ({ slug, lang }) =>
        lang
          ? `/products/slug/${encodeURIComponent(slug)}?lang=${lang}`
          : `/products/slug/${encodeURIComponent(slug)}`,
      providesTags: (_result, _error, { slug }) => [{ type: 'Product', id: slug }],
    }),
  }),
});

export const {
  useGetProductsQuery,
  useGetNewArrivalsQuery,
  useGetBestSellersQuery,
  useGetProductByIdQuery,
  useLazyGetProductByIdQuery,
  useGetProductBySlugQuery,
} = productsApi;
