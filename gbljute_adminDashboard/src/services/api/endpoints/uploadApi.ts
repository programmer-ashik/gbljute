import { apiSlice } from '../apiSlice';
import type { ApiSuccessResponse } from '@/types';

export interface UploadedAsset {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
  format?: string;
  bytes?: number;
  originalName: string;
}

export const uploadApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    uploadImages: builder.mutation<ApiSuccessResponse<UploadedAsset[]>, File[]>({
      query: (files) => {
        const body = new FormData();
        files.forEach((file) => body.append('files', file));
        return {
          url: '/uploads/images',
          method: 'POST',
          body,
        };
      },
    }),
    uploadProductImages: builder.mutation<ApiSuccessResponse<UploadedAsset[]>, File[]>({
      query: (files) => {
        const body = new FormData();
        files.forEach((file) => body.append('files', file));
        return { url: '/uploads/product-images', method: 'POST', body };
      },
    }),
    uploadCategoryImages: builder.mutation<ApiSuccessResponse<UploadedAsset[]>, File[]>({
      query: (files) => {
        const body = new FormData();
        files.forEach((file) => body.append('files', file));
        return { url: '/uploads/category-images', method: 'POST', body };
      },
    }),
    /** Images or PDFs for a quotation (proofs, message attachments). Up to 5 files, 8 MB each. */
    uploadDesignFiles: builder.mutation<ApiSuccessResponse<UploadedAsset[]>, File[]>({
      query: (files) => {
        const body = new FormData();
        files.forEach((file) => body.append('files', file));
        return { url: '/uploads/designs', method: 'POST', body };
      },
    }),
    deleteImages: builder.mutation<
      ApiSuccessResponse<{ deleted: string[]; skipped: string[]; inUse: string[] }>,
      { urls?: string[]; publicIds?: string[] }
    >({
      query: (body) => ({
        url: '/uploads/delete',
        method: 'POST',
        body,
      }),
    }),
  }),
});

export const { useUploadImagesMutation, useUploadProductImagesMutation, useUploadCategoryImagesMutation, useUploadDesignFilesMutation, useDeleteImagesMutation } = uploadApi;
