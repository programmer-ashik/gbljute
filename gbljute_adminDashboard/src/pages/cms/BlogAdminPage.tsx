import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import {
  Alert,
  Badge,
  Button,
  Icon,
  IconButton,
  Modal,
  Table,
  TableContainer,
  TableEmpty,
  TableSkeleton,
  Td,
  Th,
  useConfirm,
} from '@/components/ui';
import { publicSiteUrl } from '@/config/navigation';
import { getErrorMessage } from '@/utils';
import {
  useCreateBlogMutation,
  useDeleteBlogMutation,
  useGetAdminBlogsQuery,
  useUpdateBlogMutation,
} from '@/services/api';
import type { BlogPost, LocalizedText } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField } from './cmsForm';
import { emptyText } from './cmsUtils';

type Draft = {
  slug: string;
  image: string;
  title: LocalizedText;
  excerpt: LocalizedText;
  body: LocalizedText;
  isPublished: boolean;
  sortOrder: number;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const emptyDraft = (): Draft => ({
  slug: '',
  image: '',
  title: emptyText(),
  excerpt: emptyText(),
  body: emptyText(),
  // New posts start as drafts so nothing half-written goes live.
  isPublished: false,
  sortOrder: 0,
});

const fromPost = (item: BlogPost): Draft => ({
  slug: item.slug,
  image: item.image || '',
  title: item.title ?? emptyText(),
  excerpt: item.excerpt ?? emptyText(),
  body: item.body ?? emptyText(),
  isPublished: item.isPublished,
  sortOrder: item.sortOrder,
});

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function BlogAdminPage() {
  const { data, isLoading, isError, refetch } = useGetAdminBlogsQuery();
  const [createItem, { isLoading: creating }] = useCreateBlogMutation();
  const [updateItem, { isLoading: updating }] = useUpdateBlogMutation();
  const [deleteItem] = useDeleteBlogMutation();
  const confirm = useConfirm();
  const items = useMemo(() => data?.data ?? [], [data]);
  const [editing, setEditing] = useState<{ id?: string; originalSlug?: string; draft: Draft } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');

  const counts = useMemo(
    () => ({
      all: items.length,
      published: items.filter((item) => item.isPublished).length,
      draft: items.filter((item) => !item.isPublished).length,
    }),
    [items],
  );
  const visible = items.filter((item) =>
    filter === 'all' ? true : filter === 'published' ? item.isPublished : !item.isPublished,
  );

  const draft = editing?.draft;
  const slugValue = draft?.slug.trim() ?? '';
  const errors: Partial<Record<'title' | 'slug', string>> = {};
  if (draft && !draft.title.en.trim()) errors.title = 'Enter the English title';
  if (slugValue && !SLUG.test(slugValue)) errors.slug = 'Use lowercase letters, numbers and hyphens only';
  const shownErrors = submitted ? errors : {};
  const slugChanged = Boolean(editing?.id && editing.originalSlug && slugValue && slugValue !== editing.originalSlug);

  const patch = (next: Partial<Draft>) =>
    setEditing((current) => current && { ...current, draft: { ...current.draft, ...next } });

  const open = (value: { id?: string; originalSlug?: string; draft: Draft }) => {
    setSubmitted(false);
    setEditing(value);
  };

  const save = async () => {
    if (!editing) return;
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const payload = { ...editing.draft, slug: slugValue || undefined };
    try {
      if (editing.id) await updateItem({ id: editing.id, body: payload }).unwrap();
      else await createItem(payload).unwrap();
      toast.success(editing.draft.isPublished ? 'Post saved and published' : 'Draft saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save blog post'));
    }
  };

  const remove = async (item: BlogPost) => {
    const ok = await confirm({
      title: 'Delete this post?',
      message: `“${item.title?.en || 'Untitled'}” and all its translations are deleted and its web address stops working. To take it offline for now, unpublish it instead.`,
      confirmLabel: 'Delete post',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteItem(item._id).unwrap();
      toast.success('Post deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete the post'));
    }
  };

  const tabs = [
    ['all', 'All'],
    ['published', 'Published'],
    ['draft', 'Drafts'],
  ] as const;

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Blog"
        hint="Articles for buyers. The latest published posts also appear on the home page. Write in English; the other languages are translated on save."
        action={<Button icon="plus" onClick={() => open({ draft: emptyDraft() })}>New post</Button>}
      />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load posts"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        />
      )}

      {isLoading ? (
        <TableSkeleton rows={4} columns={4} label="Loading posts…" />
      ) : (
        <TableContainer
          label="Blog posts"
          toolbar={
            <div role="tablist" aria-label="Filter posts" className="flex flex-wrap gap-1">
              {tabs.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={filter === key}
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-3 py-1 text-sm transition-colors ${
                    filter === key ? 'bg-primary-50 font-medium text-heading ring-1 ring-primary-200' : 'text-secondary-text hover:bg-surface-foreground'
                  }`}
                >
                  {label} <span className="tabular-nums text-muted-text">{counts[key]}</span>
                </button>
              ))}
            </div>
          }
        >
          <Table>
            <thead>
              <tr>
                <Th>Post</Th>
                <Th>Status</Th>
                <Th>Published</Th>
                <Th align="right"><span className="sr-only">Actions</span></Th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <TableEmpty
                  colSpan={4}
                  icon="newspaper"
                  title={items.length === 0 ? 'No posts yet' : 'No posts in this view'}
                  description={items.length === 0 ? 'Write about materials, sourcing and care to help buyers.' : undefined}
                  action={items.length === 0 ? <Button size="sm" icon="plus" onClick={() => open({ draft: emptyDraft() })}>New post</Button> : undefined}
                />
              ) : (
                visible.map((item) => {
                  const title = item.title?.en || 'Untitled';
                  return (
                    <tr key={item._id}>
                      <Td>
                        <div className="flex min-w-64 items-center gap-3">
                          {item.image ? (
                            <img src={item.image} alt="" loading="lazy" className="h-12 w-16 shrink-0 rounded-md border border-border-default object-cover" />
                          ) : (
                            <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md bg-surface-foreground text-muted-text">
                              <Icon name="image" size={16} />
                            </span>
                          )}
                          <div className="min-w-0">
                            <button
                              type="button"
                              className="block max-w-md truncate text-left font-medium text-heading hover:underline"
                              onClick={() => open({ id: item._id, originalSlug: item.slug, draft: fromPost(item) })}
                            >
                              {title}
                            </button>
                            <p className="truncate font-mono text-xs text-muted-text">/blog/{item.slug}</p>
                          </div>
                        </div>
                      </Td>
                      <Td>
                        <Badge tone={item.isPublished ? 'success' : 'neutral'} dot>
                          {item.isPublished ? 'Published' : 'Draft'}
                        </Badge>
                      </Td>
                      <Td className="whitespace-nowrap text-secondary-text">
                        {item.isPublished && item.publishedAt ? dateFormat.format(new Date(item.publishedAt)) : '—'}
                      </Td>
                      <Td align="right">
                        <div className="inline-flex gap-1">
                          {item.isPublished && (
                            <a
                              href={`${publicSiteUrl}/blog/${encodeURIComponent(item.slug)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-ghost btn-sm btn-icon"
                              aria-label={`View ${title} on the website`}
                              title="View on website"
                            >
                              <Icon name="externalLink" size={16} />
                            </a>
                          )}
                          <IconButton icon="pencil" variant="ghost" size="sm" label={`Edit ${title}`} onClick={() => open({ id: item._id, originalSlug: item.slug, draft: fromPost(item) })} />
                          <IconButton icon="trash" variant="ghost" size="sm" label={`Delete ${title}`} onClick={() => void remove(item)} />
                        </div>
                      </Td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </Table>
        </TableContainer>
      )}

      <Modal
        open={Boolean(editing)}
        title={editing?.id ? 'Edit post' : 'New post'}
        description="Write in English; the other languages are translated on save."
        onClose={() => setEditing(null)}
        closeOnBackdrop={false}
        size="xl"
        footer={
          <>
            <label className="mr-auto flex items-center gap-2 text-sm text-heading">
              <input type="checkbox" className="h-4 w-4" checked={draft?.isPublished ?? false} onChange={(event) => patch({ isPublished: event.target.checked })} />
              Published on the website
            </label>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form="blog-form" loading={creating || updating} loadingText="Saving…">
              {draft?.isPublished ? 'Save and publish' : 'Save draft'}
            </Button>
          </>
        }
      >
        {draft ? (
          <form
            id="blog-form"
            noValidate
            className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <div className="space-y-4">
              <div>
                <BilingualInput label="Title" required value={draft.title} onChange={(title) => patch({ title })} />
                {shownErrors.title && <p className="mt-1 text-sm text-error">{shownErrors.title}</p>}
              </div>
              <BilingualInput label="Excerpt" textarea value={draft.excerpt} onChange={(excerpt) => patch({ excerpt })} hint="One or two sentences shown on cards and in search results." />
              <BilingualInput label="Body" textarea value={draft.body} onChange={(body) => patch({ body })} />
            </div>
            <aside className="space-y-4">
              <ImageField label="Cover image" guide="blogCover" url={draft.image} onChange={(image) => patch({ image })} />
              <FormField
                label="Web address"
                htmlFor="blog-slug"
                error={shownErrors.slug}
                hint={slugChanged ? undefined : 'Leave blank to create it from the title.'}
              >
                <div className="flex items-center rounded-lg">
                  <span className="mr-1 shrink-0 font-mono text-xs text-muted-text">/blog/</span>
                  <FormInput
                    id="blog-slug"
                    value={draft.slug}
                    placeholder="from-the-title"
                    aria-invalid={Boolean(shownErrors.slug) || undefined}
                    onChange={(event) => patch({ slug: event.target.value.toLowerCase().replace(/\s+/g, '-') })}
                  />
                </div>
              </FormField>
              {slugChanged && (
                <Alert tone="warning">Changing the web address breaks existing links to this post.</Alert>
              )}
              <FormField label="Sort order" htmlFor="blog-order">
                <FormInput
                  id="blog-order"
                  type="number"
                  step={1}
                  value={draft.sortOrder}
                  onChange={(event) => patch({ sortOrder: Math.trunc(Number(event.target.value) || 0) })}
                />
              </FormField>
            </aside>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
