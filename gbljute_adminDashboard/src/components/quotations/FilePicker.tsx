import { useId, useRef } from 'react';
import { toast } from 'react-toastify';
import { useUploadDesignFilesMutation } from '@/services/api';
import { Button, IconButton } from '@/components/ui';
import { getErrorMessage } from '@/utils';
import type { UploadedFile } from '@/types';

const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/svg+xml,application/pdf';

interface FilePickerProps {
  files: UploadedFile[];
  onChange: (files: UploadedFile[]) => void;
  max?: number;
  label?: string;
  disabled?: boolean;
}

/** Uploads images or PDFs to our own storage and lists them with a remove button. */
export function FilePicker({ files, onChange, max = 5, label = 'Attach files', disabled }: FilePickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [upload, { isLoading }] = useUploadDesignFilesMutation();
  const room = max - files.length;

  const pick = async (list: FileList | null) => {
    const chosen = Array.from(list ?? []);
    if (input.current) input.current.value = '';
    if (!chosen.length) return;
    const tooBig = chosen.find((file) => file.size > MAX_BYTES);
    if (tooBig) {
      toast.error(`${tooBig.name} is larger than 8 MB`);
      return;
    }
    if (chosen.length > room) {
      toast.error(`You can attach ${max} files at most`);
      return;
    }
    try {
      const result = await upload(chosen).unwrap();
      onChange([...files, ...result.data.map((asset) => ({ url: asset.url, name: asset.originalName }))]);
    } catch (error) {
      toast.error(getErrorMessage(error, 'The files could not be uploaded'));
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple={max > 1}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void pick(event.target.files)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon="upload"
          aria-describedby={hintId}
          disabled={disabled || room <= 0}
          loading={isLoading}
          loadingText="Uploading…"
          onClick={() => input.current?.click()}
        >
          {label}
        </Button>
        <span id={hintId} className="text-xs text-muted-text">
          JPG, PNG, WebP, SVG or PDF, up to 8 MB{max > 1 ? `, ${max} files` : ''}
        </span>
      </div>
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((file, index) => (
            <li key={file.url} className="flex items-center justify-between gap-2 rounded-md bg-surface-foreground px-3 py-1.5 text-sm">
              <a href={file.url} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate text-accent underline-offset-2 hover:underline">
                {file.name || `File ${index + 1}`}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <IconButton
                icon="x"
                size="sm"
                label={`Remove ${file.name || `file ${index + 1}`}`}
                onClick={() => onChange(files.filter((_, i) => i !== index))}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Read-only list of uploaded files. */
export function FileLinks({ files }: { files: UploadedFile[] }) {
  const safe = files.filter((file) => /^https:\/\//i.test(file.url));
  if (!safe.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {safe.map((file, index) => (
        <li key={`${file.url}-${index}`}>
          <a href={file.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-accent underline-offset-2 hover:underline">
            {file.name || `File ${index + 1}`}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
