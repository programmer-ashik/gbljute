import { apiSlice } from '../apiSlice';
import type { ApiSuccessResponse } from '@/types';
import type {
  BlogPost,
  CatalogueRailItem,
  Certificate,
  HeroBanner,
  NavItem,
  Partner,
  SiteSettings,
} from '@/types/cms.types';

export const cmsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getSiteSettings: builder.query<ApiSuccessResponse<SiteSettings>, void>({
      query: () => '/cms/settings',
      providesTags: ['CmsSettings'],
    }),
    updateSiteSettings: builder.mutation<ApiSuccessResponse<SiteSettings>, Partial<SiteSettings>>({
      query: (body) => ({ url: '/cms/settings', method: 'PATCH', body }),
      invalidatesTags: ['CmsSettings'],
    }),

    getBanners: builder.query<ApiSuccessResponse<HeroBanner[]>, void>({
      query: () => '/cms/banners',
      providesTags: ['CmsBanners'],
    }),
    createBanner: builder.mutation<ApiSuccessResponse<HeroBanner>, Partial<HeroBanner>>({
      query: (body) => ({ url: '/cms/banners', method: 'POST', body }),
      invalidatesTags: ['CmsBanners'],
    }),
    updateBanner: builder.mutation<
      ApiSuccessResponse<HeroBanner>,
      { id: string; body: Partial<HeroBanner> }
    >({
      query: ({ id, body }) => ({ url: `/cms/banners/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['CmsBanners'],
    }),
    deleteBanner: builder.mutation<ApiSuccessResponse<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/cms/banners/${id}`, method: 'DELETE' }),
      invalidatesTags: ['CmsBanners'],
    }),

    getCatalogueRail: builder.query<ApiSuccessResponse<CatalogueRailItem[]>, void>({
      query: () => '/cms/catalogue-rail',
      providesTags: ['CmsCatalogueRail'],
    }),
    createCatalogueRail: builder.mutation<ApiSuccessResponse<CatalogueRailItem>, Partial<CatalogueRailItem>>({
      query: (body) => ({ url: '/cms/catalogue-rail', method: 'POST', body }),
      invalidatesTags: ['CmsCatalogueRail'],
    }),
    updateCatalogueRail: builder.mutation<ApiSuccessResponse<CatalogueRailItem>, { id: string; body: Partial<CatalogueRailItem> }>({
      query: ({ id, body }) => ({ url: `/cms/catalogue-rail/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['CmsCatalogueRail'],
    }),
    deleteCatalogueRail: builder.mutation<ApiSuccessResponse<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/cms/catalogue-rail/${id}`, method: 'DELETE' }),
      invalidatesTags: ['CmsCatalogueRail'],
    }),

    getNavItems: builder.query<ApiSuccessResponse<NavItem[]>, void>({
      query: () => '/cms/nav',
      providesTags: ['CmsNav'],
    }),
    createNavItem: builder.mutation<ApiSuccessResponse<NavItem>, Partial<NavItem>>({
      query: (body) => ({ url: '/cms/nav', method: 'POST', body }),
      invalidatesTags: ['CmsNav'],
    }),
    updateNavItem: builder.mutation<
      ApiSuccessResponse<NavItem>,
      { id: string; body: Partial<NavItem> }
    >({
      query: ({ id, body }) => ({ url: `/cms/nav/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['CmsNav'],
    }),
    deleteNavItem: builder.mutation<ApiSuccessResponse<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/cms/nav/${id}`, method: 'DELETE' }),
      invalidatesTags: ['CmsNav'],
    }),

    getCertificates: builder.query<ApiSuccessResponse<Certificate[]>, void>({
      query: () => '/cms/certificates',
      providesTags: ['CmsCertificates'],
    }),
    createCertificate: builder.mutation<ApiSuccessResponse<Certificate>, Partial<Certificate>>({
      query: (body) => ({ url: '/cms/certificates', method: 'POST', body }),
      invalidatesTags: ['CmsCertificates'],
    }),
    updateCertificate: builder.mutation<
      ApiSuccessResponse<Certificate>,
      { id: string; body: Partial<Certificate> }
    >({
      query: ({ id, body }) => ({ url: `/cms/certificates/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['CmsCertificates'],
    }),
    deleteCertificate: builder.mutation<ApiSuccessResponse<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/cms/certificates/${id}`, method: 'DELETE' }),
      invalidatesTags: ['CmsCertificates'],
    }),

    getPartners: builder.query<ApiSuccessResponse<Partner[]>, void>({
      query: () => '/cms/partners',
      providesTags: ['CmsPartners'],
    }),
    createPartner: builder.mutation<ApiSuccessResponse<Partner>, Partial<Partner>>({
      query: (body) => ({ url: '/cms/partners', method: 'POST', body }),
      invalidatesTags: ['CmsPartners'],
    }),
    updatePartner: builder.mutation<
      ApiSuccessResponse<Partner>,
      { id: string; body: Partial<Partner> }
    >({
      query: ({ id, body }) => ({ url: `/cms/partners/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['CmsPartners'],
    }),
    deletePartner: builder.mutation<ApiSuccessResponse<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/cms/partners/${id}`, method: 'DELETE' }),
      invalidatesTags: ['CmsPartners'],
    }),

    getAdminBlogs: builder.query<ApiSuccessResponse<BlogPost[]>, void>({
      query: () => '/cms/admin/blogs',
      providesTags: ['CmsBlogs'],
    }),
    createBlog: builder.mutation<ApiSuccessResponse<BlogPost>, Partial<BlogPost>>({
      query: (body) => ({ url: '/cms/admin/blogs', method: 'POST', body }),
      invalidatesTags: ['CmsBlogs'],
    }),
    updateBlog: builder.mutation<
      ApiSuccessResponse<BlogPost>,
      { id: string; body: Partial<BlogPost> }
    >({
      query: ({ id, body }) => ({ url: `/cms/admin/blogs/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['CmsBlogs'],
    }),
    deleteBlog: builder.mutation<ApiSuccessResponse<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/cms/admin/blogs/${id}`, method: 'DELETE' }),
      invalidatesTags: ['CmsBlogs'],
    }),
  }),
});

export const {
  useGetSiteSettingsQuery,
  useUpdateSiteSettingsMutation,
  useGetBannersQuery,
  useCreateBannerMutation,
  useUpdateBannerMutation,
  useDeleteBannerMutation,
  useGetCatalogueRailQuery,
  useCreateCatalogueRailMutation,
  useUpdateCatalogueRailMutation,
  useDeleteCatalogueRailMutation,
  useGetNavItemsQuery,
  useCreateNavItemMutation,
  useUpdateNavItemMutation,
  useDeleteNavItemMutation,
  useGetCertificatesQuery,
  useCreateCertificateMutation,
  useUpdateCertificateMutation,
  useDeleteCertificateMutation,
  useGetPartnersQuery,
  useCreatePartnerMutation,
  useUpdatePartnerMutation,
  useDeletePartnerMutation,
  useGetAdminBlogsQuery,
  useCreateBlogMutation,
  useUpdateBlogMutation,
  useDeleteBlogMutation,
} = cmsApi;
