import { IMAGE_GUIDES, UPLOAD_FILE_NOTE, type ImageGuideKey } from '@/config/imageGuides';
import { Icon } from '@/components/ui/Icon';

/**
 * Compact upload guidance: one line with the shape and size to prepare,
 * plus a "Tips" toggle that reveals how the image is used.
 */
export function ImageGuideNote({ guide, className = '' }: { guide: ImageGuideKey; className?: string }) {
  const { ratio, size, tip } = IMAGE_GUIDES[guide];
  return (
    <details className={`group max-w-xl text-xs ${className}`}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 rounded-md py-0.5 text-secondary-text marker:hidden hover:text-heading [&::-webkit-details-marker]:hidden">
        <Icon name="image" size={14} className="text-muted-text" />
        <span>
          <span className="font-medium text-heading">{ratio}</span>
          {size !== '—' && <span className="tabular-nums"> · {size}</span>}
        </span>
        <span className="inline-flex items-center gap-0.5 rounded px-1 font-medium text-accent underline-offset-2 group-hover:underline">
          <span className="group-open:hidden">Tips</span>
          <span className="hidden group-open:inline">Hide tips</span>
          <Icon name="chevronDown" size={12} className="transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="mt-1.5 space-y-1 rounded-md border-l-2 border-jute bg-surface-foreground px-3 py-2 leading-relaxed text-secondary-text">
        <p>{tip}</p>
        <p className="text-muted-text">{UPLOAD_FILE_NOTE}</p>
      </div>
    </details>
  );
}
