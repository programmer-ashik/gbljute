import { API_BASE_URL } from '@/utils/constants';
import type { UploadedFile } from '@/types';

export const MAX_DESIGN_FILES = 5;
export const DESIGN_FILE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/svg+xml,application/pdf';

/** Uploads buyer artwork (logos, own designs, mockups) through the website's design upload. */
export async function uploadDesignFiles(files: File[]): Promise<UploadedFile[]> {
  if (!files.length) return [];
  const body = new FormData();
  files.slice(0, MAX_DESIGN_FILES).forEach((file) => body.append('files', file));
  const response = await fetch(`${API_BASE_URL}/uploads/designs`, { method: 'POST', body, credentials: 'include' });
  const payload = (await response.json().catch(() => ({}))) as {
    data?: Array<{ url: string; originalName?: string }>;
  };
  if (!response.ok || !payload.data?.length) throw new Error('upload');
  return payload.data.map((item, index) => ({ url: item.url, name: item.originalName || files[index]?.name }));
}

/** Turns a canvas PNG (data URL) into a file and uploads it. */
export async function uploadDataUrl(dataUrl: string, name: string): Promise<UploadedFile> {
  // Decoded here rather than with fetch(), which a strict connect-src policy may refuse for data: URLs.
  const [header = '', base64 = ''] = dataUrl.split(',');
  const type = /data:([^;]+)/.exec(header)?.[1] ?? 'image/png';
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const blob = new Blob([bytes], { type });
  const [file] = await uploadDesignFiles([new File([blob], name, { type: blob.type || 'image/png' })]);
  if (!file) throw new Error('upload');
  return file;
}
