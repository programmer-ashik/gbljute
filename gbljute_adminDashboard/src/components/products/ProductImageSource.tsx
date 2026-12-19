import { useRef, type ChangeEvent } from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { toast } from 'react-toastify';
import { useUploadProductImagesMutation } from '@/services/api/endpoints/uploadApi';
import { getErrorMessage } from '@/utils';

export function ProductImageSource({ onUploaded, onAddUrl, label = 'Add images' }: {
  onUploaded: (urls: string[]) => void;
  onAddUrl: () => void;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollSnapshot = useRef<{ container: HTMLElement; top: number } | null>(null);
  const [upload, { isLoading }] = useUploadProductImagesMutation();

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    event.target.blur();
    if (!files.length) return;
    const scrollContainer = scrollSnapshot.current?.container ?? inputRef.current?.closest('.app-main') as HTMLElement | null;
    const scrollTop = scrollSnapshot.current?.top ?? scrollContainer?.scrollTop;
    try {
      const result = await upload(files).unwrap();
      onUploaded(result.data.map((asset) => asset.url));
      toast.success(`${result.data.length} WebP image${result.data.length === 1 ? '' : 's'} uploaded`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Image upload failed'));
    } finally {
      if (scrollContainer && scrollTop !== undefined) {
        requestAnimationFrame(() => requestAnimationFrame(() => { scrollContainer.scrollTop = scrollTop; }));
      }
      scrollSnapshot.current = null;
    }
  };

  return (
    <>
      <Menu as="div" className="relative inline-block">
        <MenuButton type="button" disabled={isLoading} className="btn-secondary disabled:opacity-60">
          {isLoading ? 'Uploading…' : `${label} ▾`}
        </MenuButton>
        <MenuItems anchor="bottom end" className="z-50 min-w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-lg [--anchor-gap:4px]">
          <MenuItem><button type="button" className="block w-full rounded px-3 py-2 text-left text-sm data-focus:bg-slate-100" onClick={() => {
            const container = inputRef.current?.closest('.app-main') as HTMLElement | null;
            scrollSnapshot.current = container ? { container, top: container.scrollTop } : null;
            inputRef.current?.click();
          }}>Upload WebP files</button></MenuItem>
          <MenuItem><button type="button" className="block w-full rounded px-3 py-2 text-left text-sm data-focus:bg-slate-100" onClick={onAddUrl}>Add image URL</button></MenuItem>
        </MenuItems>
      </Menu>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple className="hidden" onChange={handleFiles} />
    </>
  );
}
