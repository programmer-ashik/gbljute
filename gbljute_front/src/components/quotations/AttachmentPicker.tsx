'use client';

import { useId, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { DESIGN_FILE_ACCEPT, MAX_DESIGN_FILES, uploadDesignFiles } from '@/utils/designUpload';
import { fillCopy, type QuotationCopy } from '@/i18n/quotations';
import type { UploadedFile } from '@/types';
import { btnSecondary } from './shared';

const MAX_BYTES = 8 * 1024 * 1024;

/** Uploads images or PDFs through the website's design upload, for message attachments. */
export function AttachmentPicker({ files, onChange, copy }: { files: UploadedFile[]; onChange: (files: UploadedFile[]) => void; copy: QuotationCopy }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const hintId = useId();

  const pick = async (list: FileList | null) => {
    const chosen = Array.from(list ?? []);
    if (input.current) input.current.value = '';
    if (!chosen.length) return;
    const big = chosen.find((file) => file.size > MAX_BYTES);
    if (big) {
      toast.error(fillCopy(copy.fileTooBig, { name: big.name }));
      return;
    }
    if (files.length + chosen.length > MAX_DESIGN_FILES) {
      toast.error(copy.tooManyFiles);
      return;
    }
    setBusy(true);
    try {
      onChange([...files, ...(await uploadDesignFiles(chosen))]);
    } catch {
      toast.error(copy.uploadError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <input
        ref={input}
        type="file"
        multiple
        accept={DESIGN_FILE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void pick(event.target.files)}
      />
      <button
        type="button"
        className={`${btnSecondary} !px-4 !py-2`}
        aria-describedby={hintId}
        disabled={busy || files.length >= MAX_DESIGN_FILES}
        onClick={() => input.current?.click()}
      >
        {busy ? copy.uploading : copy.attach}
      </button>
      <p id={hintId} className="mt-1 text-xs text-ink-muted">
        {copy.attachHint}
      </p>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((file, index) => (
            <li key={file.url} className="flex items-center justify-between gap-3 bg-sand/40 px-3 py-1.5 text-sm">
              <span className="min-w-0 truncate">{file.name || file.url}</span>
              <button
                type="button"
                className="text-xs text-ink-muted underline underline-offset-4 hover:text-ink"
                onClick={() => onChange(files.filter((_, i) => i !== index))}
              >
                {fillCopy(copy.remove, { name: file.name || String(index + 1) })}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
