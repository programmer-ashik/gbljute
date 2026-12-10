import { apiSlice } from '../apiSlice';
import type { ApiSuccessResponse, CmsBlog, CmsPublicContent, Language } from '@/types';

export const cmsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getCmsContent: builder.query<ApiSuccessResponse<CmsPublicContent>, { lang?: Language } | void>({
      query: (params) =>
        params?.lang ? `/cms/public?lang=${params.lang}` : '/cms/public',
      providesTags: ['Cms'],
    }),
    getBlogs: builder.query<
      ApiSuccessResponse<CmsBlog[]>,
      { lang?: Language; limit?: number } | void
    >({
      query: (params) => {
        const search = new URLSearchParams();
        if (params?.lang) search.set('lang', params.lang);
        if (params?.limit) search.set('limit', String(params.limit));
        const query = search.toString();
        return query ? `/cms/blogs?${query}` : '/cms/blogs';
      },
      providesTags: ['Cms'],
    }),
    getBlogBySlug: builder.query<
      ApiSuccessResponse<CmsBlog>,
      { slug: string; lang?: Language }
    >({
      query: ({ slug, lang }) => {
        const search = lang ? `?lang=${lang}` : '';
        return `/cms/blogs/slug/${encodeURIComponent(slug)}${search}`;
      },
      providesTags: ['Cms'],
    }),
  }),
});

export const {
  useGetCmsContentQuery,
  useGetBlogsQuery,
  useGetBlogBySlugQuery,
} = cmsApi;
