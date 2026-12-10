import { useState } from 'react';
import { toast } from 'react-toastify';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import {
  useCreateBlogMutation,
  useDeleteBlogMutation,
  useGetAdminBlogsQuery,
  useUpdateBlogMutation,
} from '@/services/api';
import type { LocalizedText } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField, emptyText } from './cmsForm';

type Draft = {
  slug: string;
  image: string;
  title: LocalizedText;
  excerpt: LocalizedText;
  body: LocalizedText;
  isPublished: boolean;
  sortOrder: number;
};

const emptyDraft = (): Draft => ({
  slug: '',
  image: '',
  title: emptyText(),
  excerpt: emptyText(),
  body: emptyText(),
  isPublished: true,
  sortOrder: 0,
});

export function BlogAdminPage() {
  const { data, isLoading } = useGetAdminBlogsQuery();
  const [createItem] = useCreateBlogMutation();
  const [updateItem] = useUpdateBlogMutation();
  const [deleteItem] = useDeleteBlogMutation();
  const items = data?.data ?? [];
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);

  const save = async () => {
    if (!editing) return;
    const payload = {
      ...editing.draft,
      slug: editing.draft.slug.trim() || undefined,
    };
    try {
      if (editing.id) await updateItem({ id: editing.id, body: payload }).unwrap();
      else await createItem(payload).unwrap();
      toast.success('Blog post saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save blog post'));
    }
  };

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Blog"
        hint="Upload posts with a cover image and English / Spanish copy. Latest posts appear on the homepage."
        action={
          <button type="button" className="btn-primary" onClick={() => setEditing({ draft: emptyDraft() })}>
            Add post
          </button>
        }
      />
      {isLoading ? <p className="text-sm text-slate-500">Loading…</p> : null}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <article key={item._id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {item.image ? <img src={item.image} alt="" className="h-36 w-full object-cover" /> : null}
            <div className="p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {item.isPublished ? 'Published' : 'Draft'} · /{item.slug}
              </p>
              <p className="mt-1 font-semibold">{item.title?.en || item.title?.es}</p>
              <div className="mt-3 flex gap-3 text-sm">
                <button
                  type="button"
                  className="text-primary-600"
                  onClick={() =>
                    setEditing({
                      id: item._id,
                      draft: {
                        slug: item.slug,
                        image: item.image || '',
                        title: item.title ?? emptyText(),
                        excerpt: item.excerpt ?? emptyText(),
                        body: item.body ?? emptyText(),
                        isPublished: item.isPublished,
                        sortOrder: item.sortOrder,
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
            </div>
          </article>
        ))}
      </div>
      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit post' : 'Add post'} onClose={() => setEditing(null)} size="xl">
        {editing ? (
          <div className="space-y-4">
            <ImageField
              label="Cover image"
              url={editing.draft.image}
              onChange={(image) => setEditing({ ...editing, draft: { ...editing.draft, image } })}
            />
            <BilingualInput
              label="Title"
              required
              value={editing.draft.title}
              onChange={(title) => setEditing({ ...editing, draft: { ...editing.draft, title } })}
            />
            <FormField label="Slug (optional)">
              <FormInput
                value={editing.draft.slug}
                placeholder="auto from Spanish / English title"
                onChange={(event) =>
                  setEditing({ ...editing, draft: { ...editing.draft, slug: event.target.value } })
                }
              />
            </FormField>
            <BilingualInput
              label="Excerpt"
              textarea
              value={editing.draft.excerpt}
              onChange={(excerpt) => setEditing({ ...editing, draft: { ...editing.draft, excerpt } })}
            />
            <BilingualInput
              label="Body"
              textarea
              value={editing.draft.body}
              onChange={(body) => setEditing({ ...editing, draft: { ...editing.draft, body } })}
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
                checked={editing.draft.isPublished}
                onChange={(event) =>
                  setEditing({ ...editing, draft: { ...editing.draft, isPublished: event.target.checked } })
                }
              />
              Published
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
