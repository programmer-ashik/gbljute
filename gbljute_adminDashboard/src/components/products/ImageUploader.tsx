import { type ChangeEvent } from 'react';
import { toast } from 'react-toastify';
import { useUploadImagesMutation, useUploadProductImagesMutation } from '@/services/api/endpoints/uploadApi';
import { getErrorMessage } from '@/utils';
import { ImageGuideNote } from '@/components/media/ImageGuideNote';
import { Icon } from '@/components/ui/Icon';
import { Spinner } from '@/components/ui/Spinner';
import type { ImageGuideKey } from '@/config/imageGuides';

export function ImageUploader({
  onUploaded,
  label = 'Upload images',
  multiple = true,
  webp = false,
  guide,
}: {
  onUploaded: (urls: string[]) => void;
  label?: string;
  multiple?: boolean;
  webp?: boolean;
  /** Upload instructions shown under the button. */
  guide?: ImageGuideKey;
}) {
  const [uploadImages, { isLoading }] = useUploadImagesMutation();
  const [uploadProductImages, { isLoading: isUploadingWebp }] = useUploadProductImagesMutation();

  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;
    try {
      const result = await (webp ? uploadProductImages(files) : uploadImages(files)).unwrap();
      const urls = result.data.map((item) => item.url);
      onUploaded(urls);
      toast.success(`${urls.length} image${urls.length === 1 ? '' : 's'} uploaded`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Image upload failed'));
    }
  };

  const button = (
    <label className="btn-secondary cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple={multiple}
        className="sr-only"
        disabled={isLoading || isUploadingWebp}
        onChange={onChange}
      />
      {isLoading || isUploadingWebp ? <Spinner size={16} /> : <Icon name="upload" size={16} />}
      {isLoading || isUploadingWebp ? 'Uploading…' : label}
    </label>
  );
  if (!guide) return button;
  return (
    <div className="flex flex-col items-start gap-1.5">
      {button}
      <ImageGuideNote guide={guide} />
    </div>
  );
}
