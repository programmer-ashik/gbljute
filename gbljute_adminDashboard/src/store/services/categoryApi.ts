import { apiSlice } from '@/services/api/apiSlice';
import type {
  ApiSuccessResponse,
  BulkDeleteCategoriesRequest,
  BulkMutationResponse,
  BulkRestoreCategoriesRequest,
  BulkToggleCategoriesRequest,
  Category,
  CategoryAnalyticsItem,
  CategoryDashboardStats,
  CategoryStats,
  CategoryTreeNode,
  CategoriesQueryParams,
  CreateCategoryRequest,
  DeleteCategoryRequest,
  PaginatedResponse,
  ToggleCategoryStatusRequest,
  ToggleCategoryStatusResponse,
  UpdateCategoryRequest,
} from '@/types';

const buildCategoriesQuery = (params: CategoriesQueryParams): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.search) searchParams.set('search', params.search);
  if (params.parentCategory) searchParams.set('parentCategory', params.parentCategory);
  if (params.isActive !== undefined) searchParams.set('isActive', String(params.isActive));
  if (params.parentOnly !== undefined) searchParams.set('parentOnly', String(params.parentOnly));
  if (params.includeDeleted !== undefined)
    searchParams.set('includeDeleted', String(params.includeDeleted));
  if (params.includeInactive !== undefined)
    searchParams.set('includeInactive', String(params.includeInactive));
  if (params.lang) searchParams.set('lang', params.lang);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

const categoryListTags = [
  { type: 'Categories' as const, id: 'LIST' },
  { type: 'Categories' as const, id: 'TREE' },
  { type: 'Categories' as const, id: 'DELETED' },
];

/**
 * RTK Query slice for CategoryController.
 * Paths match the live backend: `/api/v1/categories/*`
 * (not the shorthand `/api/categories` aliases).
 */
export const categoryApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    createCategory: builder.mutation<ApiSuccessResponse<Category>, CreateCategoryRequest>({
      query: (body) => ({ url: '/categories', method: 'POST', body }),
      invalidatesTags: categoryListTags,
    }),

    getAllCategories: builder.query<
      ApiSuccessResponse<PaginatedResponse<Category>>,
      CategoriesQueryParams | void
    >({
      query: (params = {}) => `/categories${buildCategoriesQuery(params ?? {})}`,
      providesTags: (result) =>
        result
          ? [
              ...result.data.data.map(({ _id }) => ({ type: 'Category' as const, id: _id })),
              { type: 'Categories', id: 'LIST' },
            ]
          : [{ type: 'Categories', id: 'LIST' }],
    }),

    getCategoryTree: builder.query<ApiSuccessResponse<CategoryTreeNode[]>, void>({
      query: () => '/categories/tree',
      providesTags: [{ type: 'Categories', id: 'TREE' }],
    }),

    getCategoryById: builder.query<ApiSuccessResponse<Category>, { id: string; lang?: string }>({
      query: ({ id, lang }) =>
        lang ? `/categories/${id}?lang=${lang}` : `/categories/${id}`,
      providesTags: (_result, _error, { id }) => [{ type: 'Category', id }],
    }),

    updateCategory: builder.mutation<
      ApiSuccessResponse<Category>,
      { id: string; body: UpdateCategoryRequest }
    >({
      query: ({ id, body }) => ({ url: `/categories/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Category', id },
        ...categoryListTags,
      ],
    }),

    toggleCategoryStatus: builder.mutation<
      ToggleCategoryStatusResponse,
      { id: string; body: ToggleCategoryStatusRequest }
    >({
      query: ({ id, body }) => ({
        url: `/categories/${id}/toggle`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: categoryListTags,
    }),

    softDeleteCategory: builder.mutation<
      ApiSuccessResponse<Category>,
      { id: string; body?: DeleteCategoryRequest }
    >({
      query: ({ id, body }) => ({
        url: `/categories/${id}`,
        method: 'DELETE',
        body: body ?? {},
      }),
      invalidatesTags: categoryListTags,
    }),

    restoreCategory: builder.mutation<ApiSuccessResponse<Category>, string>({
      query: (id) => ({ url: `/categories/${id}/restore`, method: 'PATCH' }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Category', id },
        ...categoryListTags,
      ],
    }),

    permanentDelete: builder.mutation<
      void,
      { id: string; body?: DeleteCategoryRequest }
    >({
      query: ({ id, body }) => ({
        url: `/categories/${id}/permanent`,
        method: 'DELETE',
        body: body ?? {},
      }),
      invalidatesTags: categoryListTags,
    }),

    getSubCategories: builder.query<
      ApiSuccessResponse<Category[]>,
      { id: string; lang?: string }
    >({
      query: ({ id, lang }) =>
        lang
          ? `/categories/${id}/sub-categories?lang=${lang}`
          : `/categories/${id}/sub-categories`,
      providesTags: (_result, _error, { id }) => [
        { type: 'Category', id },
        { type: 'Categories', id: 'LIST' },
      ],
    }),

    bulkToggleStatus: builder.mutation<
      ApiSuccessResponse<BulkMutationResponse>,
      BulkToggleCategoriesRequest
    >({
      query: (body) => ({ url: '/categories/bulk/toggle', method: 'PATCH', body }),
      invalidatesTags: categoryListTags,
    }),

    bulkDelete: builder.mutation<
      ApiSuccessResponse<BulkMutationResponse>,
      BulkDeleteCategoriesRequest
    >({
      query: (body) => ({ url: '/categories/bulk', method: 'DELETE', body }),
      invalidatesTags: categoryListTags,
    }),

    bulkRestore: builder.mutation<
      ApiSuccessResponse<BulkMutationResponse>,
      BulkRestoreCategoriesRequest
    >({
      query: (body) => ({ url: '/categories/bulk/restore', method: 'PATCH', body }),
      invalidatesTags: categoryListTags,
    }),

    getCategoryStats: builder.query<ApiSuccessResponse<CategoryStats>, string>({
      query: (id) => `/categories/${id}/stats`,
      providesTags: (_result, _error, id) => [{ type: 'Category', id }],
    }),

    getDashboardStats: builder.query<ApiSuccessResponse<CategoryDashboardStats>, void>({
      query: () => '/categories/dashboard/stats',
      providesTags: ['Categories'],
    }),

    getDeletedCategories: builder.query<
      ApiSuccessResponse<PaginatedResponse<Category>>,
      { page?: number; limit?: number; lang?: string } | void
    >({
      query: (params = {}) => {
        const queryParams = params ?? {};
        const searchParams = new URLSearchParams();
        if (queryParams.page) searchParams.set('page', String(queryParams.page));
        if (queryParams.limit) searchParams.set('limit', String(queryParams.limit));
        if (queryParams.lang) searchParams.set('lang', queryParams.lang);
        const query = searchParams.toString();
        return query ? `/categories/deleted?${query}` : '/categories/deleted';
      },
      providesTags: [{ type: 'Categories', id: 'DELETED' }],
    }),

    getCategoryAnalytics: builder.query<
      ApiSuccessResponse<CategoryAnalyticsItem[]>,
      { lang?: string } | void
    >({
      query: (params = {}) =>
        params?.lang ? `/categories/analytics?lang=${params.lang}` : '/categories/analytics',
      providesTags: ['Categories'],
    }),
  }),
});

export const {
  useCreateCategoryMutation,
  useGetAllCategoriesQuery,
  useGetCategoryTreeQuery,
  useGetCategoryByIdQuery,
  useUpdateCategoryMutation,
  useToggleCategoryStatusMutation,
  useSoftDeleteCategoryMutation,
  useRestoreCategoryMutation,
  usePermanentDeleteMutation,
  useGetSubCategoriesQuery,
  useBulkToggleStatusMutation,
  useBulkDeleteMutation,
  useBulkRestoreMutation,
  useGetCategoryStatsQuery,
  useGetDashboardStatsQuery,
  useGetDeletedCategoriesQuery,
  useGetCategoryAnalyticsQuery,
} = categoryApi;

/** Aliases used by existing pages */
export const useGetCategoriesQuery = useGetAllCategoriesQuery;
export const useGetCategoryDashboardStatsQuery = useGetDashboardStatsQuery;
export const useBulkToggleCategoriesMutation = useBulkToggleStatusMutation;
export const useBulkDeleteCategoriesMutation = useBulkDeleteMutation;
export const useBulkRestoreCategoriesMutation = useBulkRestoreMutation;
export const usePermanentDeleteCategoryMutation = usePermanentDeleteMutation;
export const useDeleteCategoryMutation = useSoftDeleteCategoryMutation;
