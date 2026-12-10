import { ImageUploader } from '@/components/products/ImageUploader';
import { FormField } from '@/components/forms/FormField';
import { useDestroyUploadedMedia } from '@/hooks/useDestroyUploadedMedia';

export function ImageField({
  label,
  url,
  onChange,
  required,
  error,
  tooltip,
}: {
  label: string;
  url: string;
  onChange: (url: string) => void;
  required?: boolean;
  error?: string;
  tooltip?: string;
}) {
  const destroyUploadedMedia = useDestroyUploadedMedia();

  const replaceWith = (next: string) => {
    if (url && url !== next) {
      void destroyUploadedMedia([url]);
    }
    onChange(next);
  };

  return (
    <FormField label={label} required={required} error={error} tooltip={tooltip}>
      <div className="flex flex-wrap items-center gap-3">
        {url ? (
          <img src={url} alt="" className="h-20 w-20 rounded-lg object-cover" />
        ) : (
          <span className="flex h-20 w-20 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-400">
            No image
          </span>
        )}
        <div className="space-y-2">
          <ImageUploader
            multiple={false}
            label={url ? 'Replace image' : 'Upload image'}
            onUploaded={(urls) => {
              if (urls[0]) replaceWith(urls[0]);
            }}
          />
          {url ? (
            <button
              type="button"
              className="block text-sm text-red-600"
              onClick={() => {
                void destroyUploadedMedia([url]);
                onChange('');
              }}
            >
              Remove
            </button>
          ) : null}
          <p className="text-xs text-slate-500">
            Remove or replace permanently deletes the file from Cloudinary.
          </p>
        </div>
      </div>
    </FormField>
  );
}
