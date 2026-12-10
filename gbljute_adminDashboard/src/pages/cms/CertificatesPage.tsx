import { useState } from 'react';
import { toast } from 'react-toastify';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import {
  useCreateCertificateMutation,
  useDeleteCertificateMutation,
  useGetCertificatesQuery,
  useUpdateCertificateMutation,
} from '@/services/api';
import type { LocalizedText } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField, emptyText } from './cmsForm';

type Draft = {
  image: string;
  title: LocalizedText;
  issuer: LocalizedText;
  description: LocalizedText;
  sortOrder: number;
  isActive: boolean;
};

const emptyDraft = (): Draft => ({
  image: '',
  title: emptyText(),
  issuer: emptyText(),
  description: emptyText(),
  sortOrder: 0,
  isActive: true,
});

export function CertificatesPage() {
  const { data, isLoading } = useGetCertificatesQuery();
  const [createItem] = useCreateCertificateMutation();
  const [updateItem] = useUpdateCertificateMutation();
  const [deleteItem] = useDeleteCertificateMutation();
  const items = data?.data ?? [];
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);

  const save = async () => {
    if (!editing) return;
    try {
      if (editing.id) await updateItem({ id: editing.id, body: editing.draft }).unwrap();
      else await createItem(editing.draft).unwrap();
      toast.success('Certificate saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save certificate'));
    }
  };

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Certifications"
        hint="Upload certificates and the issuing authority. Shown on the homepage in English and Spanish."
        action={
          <button type="button" className="btn-primary" onClick={() => setEditing({ draft: emptyDraft() })}>
            Add certificate
          </button>
        }
      />
      {isLoading ? <p className="text-sm text-slate-500">Loading…</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <article key={item._id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            {item.image ? <img src={item.image} alt="" className="mb-3 h-24 w-full object-contain" /> : null}
            <p className="font-semibold">{item.title?.en || item.title?.es}</p>
            <p className="text-sm text-slate-500">{item.issuer?.en || item.issuer?.es}</p>
            <div className="mt-3 flex gap-3 text-sm">
              <button
                type="button"
                className="text-primary-600"
                onClick={() =>
                  setEditing({
                    id: item._id,
                    draft: {
                      image: item.image || '',
                      title: item.title ?? emptyText(),
                      issuer: item.issuer ?? emptyText(),
                      description: item.description ?? emptyText(),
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
      <Modal
        open={Boolean(editing)}
        title={editing?.id ? 'Edit certificate' : 'Add certificate'}
        onClose={() => setEditing(null)}
        size="lg"
      >
        {editing ? (
          <div className="space-y-4">
            <ImageField
              label="Certificate image"
              url={editing.draft.image}
              onChange={(image) => setEditing({ ...editing, draft: { ...editing.draft, image } })}
            />
            <BilingualInput
              label="Title"
              required
              value={editing.draft.title}
              onChange={(title) => setEditing({ ...editing, draft: { ...editing.draft, title } })}
            />
            <BilingualInput
              label="Issuing authority"
              value={editing.draft.issuer}
              onChange={(issuer) => setEditing({ ...editing, draft: { ...editing.draft, issuer } })}
            />
            <BilingualInput
              label="Description"
              textarea
              value={editing.draft.description}
              onChange={(description) => setEditing({ ...editing, draft: { ...editing.draft, description } })}
            />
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
