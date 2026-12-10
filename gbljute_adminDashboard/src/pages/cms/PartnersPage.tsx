import { useState } from 'react';
import { toast } from 'react-toastify';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import {
  useCreatePartnerMutation,
  useDeletePartnerMutation,
  useGetPartnersQuery,
  useUpdatePartnerMutation,
} from '@/services/api';
import type { LocalizedText } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField, emptyText } from './cmsForm';

type Draft = {
  image: string;
  name: LocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
};

const emptyDraft = (): Draft => ({
  image: '',
  name: emptyText(),
  href: '',
  sortOrder: 0,
  isActive: true,
});

export function PartnersPage() {
  const { data, isLoading } = useGetPartnersQuery();
  const [createItem] = useCreatePartnerMutation();
  const [updateItem] = useUpdatePartnerMutation();
  const [deleteItem] = useDeletePartnerMutation();
  const items = data?.data ?? [];
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);

  const save = async () => {
    if (!editing) return;
    if (!editing.draft.image) {
      toast.error('Upload a partner logo');
      return;
    }
    try {
      if (editing.id) await updateItem({ id: editing.id, body: editing.draft }).unwrap();
      else await createItem(editing.draft).unwrap();
      toast.success('Partner saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save partner'));
    }
  };

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Trusted partners"
        hint="Upload partner logos with bilingual names. They appear on the homepage after certifications."
        action={
          <button type="button" className="btn-primary" onClick={() => setEditing({ draft: emptyDraft() })}>
            Add partner
          </button>
        }
      />
      {isLoading ? <p className="text-sm text-slate-500">Loading…</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <article key={item._id} className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm">
            {item.image ? <img src={item.image} alt="" className="mx-auto h-16 object-contain" /> : null}
            <p className="mt-3 font-medium">{item.name?.en || item.name?.es}</p>
            <div className="mt-3 flex justify-center gap-3 text-sm">
              <button
                type="button"
                className="text-primary-600"
                onClick={() =>
                  setEditing({
                    id: item._id,
                    draft: {
                      image: item.image,
                      name: item.name ?? emptyText(),
                      href: item.href || '',
                      sortOrder: item.sortOrder,
                      isActive: item.isActive,
                    },
                  })
                }
              >
                Edit
              </button>
              <button type="button" className="text-red-600" onClick={() => void deleteItem(item._id)}>
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit partner' : 'Add partner'} onClose={() => setEditing(null)}>
        {editing ? (
          <div className="space-y-4">
            <ImageField
              label="Logo"
              url={editing.draft.image}
              onChange={(image) => setEditing({ ...editing, draft: { ...editing.draft, image } })}
            />
            <BilingualInput
              label="Name"
              required
              value={editing.draft.name}
              onChange={(name) => setEditing({ ...editing, draft: { ...editing.draft, name } })}
            />
            <FormField label="Website (optional)">
              <FormInput
                value={editing.draft.href}
                onChange={(event) =>
                  setEditing({ ...editing, draft: { ...editing.draft, href: event.target.value } })
                }
              />
            </FormField>
            <FormField label="Sort order">
              <FormInput
                type="number"
                value={editing.draft.sortOrder}
                onChange={(event) =>
                  setEditing({
                    ...editing,
                    draft: { ...editing.draft, sortOrder: Number(event.target.value) || 0 },
                  })
                }
              />
            </FormField>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editing.draft.isActive}
                onChange={(event) =>
                  setEditing({ ...editing, draft: { ...editing.draft, isActive: event.target.checked } })
                }
              />
              Active
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={() => void save()}>
                Save
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
