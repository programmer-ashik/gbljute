import { toast } from 'react-toastify';
import { useDeleteImagesMutation } from '@/services/api';
import { getErrorMessage } from '@/utils';

export const uniqueMediaUrls = (urls: Array<string | undefined | null>) =>
  [...new Set(urls.map((url) => url?.trim()).filter((url): url is string => Boolean(url)))];

export function useDestroyUploadedMedia() {
  const [deleteImages] = useDeleteImagesMutation();

  return async (urls: Array<string | undefined | null>) => {
    const payload = uniqueMediaUrls(urls);
    if (!payload.length) return;
    try {
      await deleteImages({ urls: payload }).unwrap();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete image from Cloudinary'));
    }
  };
}
