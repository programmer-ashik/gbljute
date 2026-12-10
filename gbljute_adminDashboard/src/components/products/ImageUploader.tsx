import { type ChangeEvent } from 'react';
import { toast } from 'react-toastify';
import { useUploadImagesMutation } from '@/services/api/endpoints/uploadApi';
import { getErrorMessage } from '@/utils';

export function ImageUploader({
  onUploaded,
  label = 'Upload images',
  multiple = true,
}: {
  onUploaded: (urls: string[]) => void;
  label?: string;
  multiple?: boolean;
}) {
  const [uploadImages, { isLoading }] = useUploadImagesMutation();

  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;
    try {
      const result = await uploadImages(files).unwrap();
      const urls = result.data.map((item) => item.url);
      onUploaded(urls);
      toast.success(`${urls.length} image${urls.length === 1 ? '' : 's'} uploaded`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Image upload failed'));
    }
  };

  return (
    <label className="btn-secondary inline-flex cursor-pointer items-center">
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple={multiple}
        className="sr-only"
        disabled={isLoading}
        onChange={onChange}
      />
      {isLoading ? 'Uploading…' : label}
    </label>
  );
}
