import { useState } from 'react';
import { toast } from 'react-toastify';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import {
  useCreateCatalogueRailMutation,
  useDeleteCatalogueRailMutation,
  useGetCatalogueRailQuery,
  useUpdateCatalogueRailMutation,
} from '@/services/api';
import type { CatalogueRailItem, LocalizedText } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField, emptyText } from './cmsForm';

type Draft = {
  image: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
};

const emptyDraft = (): Draft => ({
  image: '', title: emptyText(), subtitle: emptyText(), href: '/catalogue', sortOrder: 0, isActive: true,
});

const fromItem = (item: CatalogueRailItem): Draft => ({
  image: item.image,
  title: item.title ?? emptyText(),
  subtitle: item.subtitle ?? emptyText(),
  href: item.href,
  sortOrder: item.sortOrder ?? 0,
  isActive: item.isActive !== false,
});

export function CatalogueRailPage() {
  const { data, isLoading, isError, refetch } = useGetCatalogueRailQuery();
  const [createItem] = useCreateCatalogueRailMutation();
  const [updateItem] = useUpdateCatalogueRailMutation();
  const [deleteItem] = useDeleteCatalogueRailMutation();
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);
  const items = data?.data ?? [];

  const save = async () => {
    if (!editing || saving) return;
    const draft = editing.draft;
    if (!draft.image || !draft.title.en.trim() || !/^\/(?!\/)[^?#]*(?:\?[^#]*)?$/.test(draft.href)) {
      toast.error('Add an image, English title, and internal path beginning with /');
      return;
    }
    setSaving(true);
    try {
      if (editing.id) await updateItem({ id: editing.id, body: draft }).unwrap();
      else await createItem(draft).unwrap();
      toast.success('Catalogue rail card saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save card'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: CatalogueRailItem) => {
    if (!window.confirm(`Delete “${item.title.en}” from the catalogue rail?`)) return;
    try {
      await deleteItem(item._id).unwrap();
      toast.success('Card deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete card'));
    }
  };

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Catalogue rail"
        hint="When this list has no active cards, the homepage shows published parent categories with images. Add cards to control the rail image, localized text, destination and order."
        action={<button type="button" className="btn-primary" onClick={() => setEditing({ draft: emptyDraft() })}>Add card</button>}
      />
      {isLoading && <p className="text-sm text-slate-500">Loading cards…</p>}
      {isError && <div className="text-sm text-red-700">Could not load cards. <button type="button" className="underline" onClick={() => void refetch()}>Retry</button></div>}
      {!isLoading && !isError && items.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-600">No cards yet. Add a card to populate the homepage catalogue rail.</p>}
      <div className="space-y-5">
        {items.map((item) => (
          <article key={item._id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <img src={item.image} alt="" className="h-[300px] w-full object-cover" />
            <div className="space-y-2 p-4">
              <div className="flex justify-between gap-2"><h2 className="font-semibold">{item.title.en || item.title.es}</h2><span className="text-xs text-slate-500">{item.isActive ? 'Active' : 'Hidden'}</span></div>
              <p className="text-sm text-slate-600">{item.subtitle.en}</p>
              <p className="break-all text-xs text-slate-500">{item.href} · Order {item.sortOrder}</p>
              <div className="flex gap-4 text-sm">
                <button type="button" className="text-primary-600" onClick={() => setEditing({ id: item._id, draft: fromItem(item) })}>Edit</button>
                <button type="button" className="text-red-600" onClick={() => void remove(item)}>Delete</button>
              </div>
            </div>
          </article>
        ))}
      </div>
      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit catalogue card' : 'Add catalogue card'} onClose={() => setEditing(null)} size="lg">
        {editing && <div className="space-y-4">
          <ImageField label="Card image" url={editing.draft.image} onChange={(image) => setEditing({ ...editing, draft: { ...editing.draft, image } })} />
          <BilingualInput label="Title" required value={editing.draft.title} onChange={(title) => setEditing({ ...editing, draft: { ...editing.draft, title } })} />
          <BilingualInput label="Subtitle" value={editing.draft.subtitle} onChange={(subtitle) => setEditing({ ...editing, draft: { ...editing.draft, subtitle } })} />
          <FormField label="Destination path"><FormInput value={editing.draft.href} placeholder="/catalogue?category=bags" onChange={(event) => setEditing({ ...editing, draft: { ...editing.draft, href: event.target.value } })} /></FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Sort order"><FormInput type="number" value={editing.draft.sortOrder} onChange={(event) => setEditing({ ...editing, draft: { ...editing.draft, sortOrder: Number(event.target.value) || 0 } })} /></FormField>
            <label className="flex items-center gap-2 pt-7 text-sm"><input type="checkbox" checked={editing.draft.isActive} onChange={(event) => setEditing({ ...editing, draft: { ...editing.draft, isActive: event.target.checked } })} />Active</label>
          </div>
          <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn-primary" disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save'}</button></div>
        </div>}
      </Modal>
    </div>
  );
}
