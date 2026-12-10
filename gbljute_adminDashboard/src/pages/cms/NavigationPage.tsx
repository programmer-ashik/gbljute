import { useState } from 'react';
import { toast } from 'react-toastify';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import {
  useCreateNavItemMutation,
  useDeleteNavItemMutation,
  useGetNavItemsQuery,
  useUpdateNavItemMutation,
} from '@/services/api';
import type { LocalizedText } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, emptyText } from './cmsForm';

type Draft = {
  label: LocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
  openInNewTab: boolean;
};

const emptyDraft = (): Draft => ({
  label: emptyText(),
  href: '/',
  sortOrder: 0,
  isActive: true,
  openInNewTab: false,
});

export function NavigationPage() {
  const { data, isLoading } = useGetNavItemsQuery();
  const [createItem] = useCreateNavItemMutation();
  const [updateItem] = useUpdateNavItemMutation();
  const [deleteItem] = useDeleteNavItemMutation();
  const items = data?.data ?? [];
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);

  const save = async () => {
    if (!editing) return;
    try {
      if (editing.id) await updateItem({ id: editing.id, body: editing.draft }).unwrap();
      else await createItem(editing.draft).unwrap();
      toast.success('Navigation item saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save nav item'));
    }
  };

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Navigation"
        hint="These bilingual menu items appear in the storefront header. Include Contact and Blog here."
        action={
          <button type="button" className="btn-primary" onClick={() => setEditing({ draft: emptyDraft() })}>
            Add link
          </button>
        }
      />
      {isLoading ? <p className="text-sm text-slate-500">Loading…</p> : null}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3">EN</th>
              <th className="px-4 py-3">ES</th>
              <th className="px-4 py-3">Path</th>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id} className="border-t border-slate-100">
                <td className="px-4 py-3">{item.label?.en}</td>
                <td className="px-4 py-3">{item.label?.es}</td>
                <td className="px-4 py-3">{item.href}</td>
                <td className="px-4 py-3">{item.sortOrder}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    className="mr-3 text-primary-600"
                    onClick={() =>
                      setEditing({
                        id: item._id,
                        draft: {
                          label: item.label ?? emptyText(),
                          href: item.href,
                          sortOrder: item.sortOrder,
                          isActive: item.isActive,
                          openInNewTab: item.openInNewTab,
                        },
                      })
                    }
                  >
                    Edit
                  </button>
                  <button type="button" className="text-red-600" onClick={() => void deleteItem(item._id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit link' : 'Add link'} onClose={() => setEditing(null)}>
        {editing ? (
          <div className="space-y-4">
            <BilingualInput
              label="Menu label"
              required
              value={editing.draft.label}
              onChange={(label) => setEditing({ ...editing, draft: { ...editing.draft, label } })}
            />
            <FormField label="Path">
              <FormInput
                value={editing.draft.href}
                placeholder="/contact"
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
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editing.draft.openInNewTab}
                onChange={(event) =>
                  setEditing({ ...editing, draft: { ...editing.draft, openInNewTab: event.target.checked } })
                }
              />
              Open in new tab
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
