import { ImageUploader } from '@/components/products/ImageUploader';
import { FormField } from '@/components/forms/FormField';
import { useDestroyUploadedMedia } from '@/hooks/useDestroyUploadedMedia';
import { ImageGuideNote } from '@/components/media/ImageGuideNote';
import type { ImageGuideKey } from '@/config/imageGuides';
import { Icon } from '@/components/ui/Icon';

export function ImageField({
  label,
  url,
  onChange,
  required,
  error,
  tooltip,
  guide,
}: {
  label: string;
  url: string;
  onChange: (url: string) => void;
  required?: boolean;
  error?: string;
  tooltip?: string;
  /** Upload instructions shown under the field. */
  guide?: ImageGuideKey;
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
      <div className="flex items-start gap-3">
        {url ? (
          <img
            src={url}
            alt={`${label} preview`}
            className="h-16 w-16 shrink-0 rounded-lg border border-border-default bg-surface-foreground object-cover"
          />
        ) : (
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-border-strong bg-muted text-muted-text">
            <Icon name="image" size={20} title="No image yet" />
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <ImageUploader
              multiple={false}
              label={url ? 'Replace' : 'Upload image'}
              onUploaded={(urls) => {
                if (urls[0]) replaceWith(urls[0]);
              }}
            />
            {url ? (
              <button
                type="button"
                className="btn-ghost btn-sm text-error hover:!bg-error-muted hover:!text-error"
                title="The file is deleted from Cloudinary once nothing uses it any more."
                onClick={() => {
                  void destroyUploadedMedia([url]);
                  onChange('');
                }}
              >
                <Icon name="trash" size={14} />
                Remove
              </button>
            ) : null}
          </div>
          {guide ? <ImageGuideNote guide={guide} /> : null}
          {url ? (
            <p className="text-xs text-muted-text">After you save, the old file is deleted permanently unless something else still uses it.</p>
          ) : null}
        </div>
      </div>
    </FormField>
  );
}
