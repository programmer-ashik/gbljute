import { apiSlice } from '../apiSlice';
import type { ApiSuccessResponse, Category, Language } from '@/types';

export const categoriesApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getCategoryTree: builder.query<
      ApiSuccessResponse<Category[]>,
      { lang?: Language } | void
    >({
      query: (params) =>
        params?.lang ? `/categories/tree?lang=${params.lang}` : '/categories/tree',
      providesTags: [{ type: 'Categories', id: 'TREE' }],
    }),
    getSubCategories: builder.query<
      ApiSuccessResponse<Category[]>,
      { id: string; lang?: Language }
    >({
      query: ({ id, lang }) =>
        lang
          ? `/categories/${id}/sub-categories?lang=${lang}`
          : `/categories/${id}/sub-categories`,
      providesTags: (_result, _error, { id }) => [{ type: 'Categories', id }],
    }),
  }),
});

export const { useGetCategoryTreeQuery, useGetSubCategoriesQuery } = categoriesApi;
