import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Icon,
  IconButton,
  Modal,
  Skeleton,
  useConfirm,
} from '@/components/ui';
import { getErrorMessage } from '@/utils';
import {
  useCreateCatalogueRailMutation,
  useDeleteCatalogueRailMutation,
  useGetCatalogueRailQuery,
  useUpdateCatalogueRailMutation,
} from '@/services/api';
import type { CatalogueRailItem, LocalizedText } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField } from './cmsForm';
import { emptyText } from './cmsUtils';

type Draft = {
  image: string;
  mobileImage: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
};

/** Same rule as the server: an internal page path only. */
const INTERNAL_PATH = /^\/(?!\/)[A-Za-z0-9/?#&=%._~-]*$/;

const emptyDraft = (sortOrder = 0): Draft => ({
  image: '',
  mobileImage: '',
  title: emptyText(),
  subtitle: emptyText(),
  href: '/catalogue',
  sortOrder,
  isActive: true,
});

const fromItem = (item: CatalogueRailItem): Draft => ({
  image: item.image,
  mobileImage: item.mobileImage ?? '',
  title: item.title ?? emptyText(),
  subtitle: item.subtitle ?? emptyText(),
  href: item.href,
  sortOrder: item.sortOrder ?? 0,
  isActive: item.isActive !== false,
});

function validate(draft: Draft) {
  const errors: Partial<Record<'image' | 'title' | 'href', string>> = {};
  if (!draft.image) errors.image = 'Upload a card image';
  if (!draft.title.en.trim()) errors.title = 'Enter the English title';
  if (draft.href.trim().length < 2 || !INTERNAL_PATH.test(draft.href.trim())) {
    errors.href = 'Use a page path on this site, starting with /';
  }
  return errors;
}

export function CatalogueRailPage() {
  const { data, isLoading, isError, refetch } = useGetCatalogueRailQuery();
  const [createItem, { isLoading: creating }] = useCreateCatalogueRailMutation();
  const [updateItem, { isLoading: updating }] = useUpdateCatalogueRailMutation();
  const [deleteItem] = useDeleteCatalogueRailMutation();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);
  const items = useMemo(
    () => [...(data?.data ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [data],
  );

  const activeCount = items.filter((item) => item.isActive !== false).length;
  const nextOrder = items.length ? Math.max(...items.map((item) => item.sortOrder ?? 0)) + 1 : 0;
  const errors = editing ? validate(editing.draft) : {};
  const shownErrors = submitted ? errors : {};
  const draft = editing?.draft;

  const patch = (next: Partial<Draft>) =>
    setEditing((current) => current && { ...current, draft: { ...current.draft, ...next } });

  const open = (value: { id?: string; draft: Draft }) => {
    setSubmitted(false);
    setEditing(value);
  };

  const save = async () => {
    if (!editing) return;
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const body = { ...editing.draft, href: editing.draft.href.trim() };
    try {
      if (editing.id) await updateItem({ id: editing.id, body }).unwrap();
      else await createItem(body).unwrap();
      toast.success('Card saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save card'));
    }
  };

  const toggleActive = async (item: CatalogueRailItem) => {
    setToggling(item._id);
    try {
      await updateItem({ id: item._id, body: { isActive: item.isActive === false } }).unwrap();
      toast.success(item.isActive === false ? 'Card shown on the home page' : 'Card hidden');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update card'));
    } finally {
      setToggling(null);
    }
  };

  const remove = async (item: CatalogueRailItem) => {
    const ok = await confirm({
      title: 'Delete this card?',
      message: `“${item.title?.en || 'Untitled'}” is removed from the catalogue rail and cannot be restored. To take it down for now, hide it instead.`,
      confirmLabel: 'Delete card',
      danger: true,
    });
    if (!ok) return;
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
        hint="The row of large image cards on the home page that leads into the catalogue, in order."
        action={
          <Button icon="plus" onClick={() => open({ draft: emptyDraft(nextOrder) })}>
            Add card
          </Button>
        }
      />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load cards"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        />
      )}

      {!isLoading && !isError && activeCount === 0 && (
        <Alert tone="info" title="Showing categories instead">
          With no shown cards, the home page fills the rail with published main categories that have images.
        </Alert>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 2 }, (_, index) => (
            <div key={index} className="surface-card overflow-hidden">
              <Skeleton className="aspect-[16/9] w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        !isError && (
          <div className="surface-card">
            <EmptyState
              icon="layers"
              title="No cards yet"
              description="Add cards to choose the images, text and destinations yourself."
              action={<Button icon="plus" onClick={() => open({ draft: emptyDraft(0) })}>Add card</Button>}
            />
          </div>
        )
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {items.map((item, position) => {
            const shown = item.isActive !== false;
            const title = item.title?.en || 'Untitled';
            return (
              <li key={item._id} className={`surface-card flex flex-col overflow-hidden ${shown ? '' : 'opacity-80'}`}>
                <div className="relative aspect-[16/9] bg-surface-foreground">
                  {item.image ? (
                    <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-text"><Icon name="image" size={28} /></div>
                  )}
                  <span className="absolute left-3 top-3 rounded-md bg-ink/75 px-2 py-0.5 text-xs font-medium tabular-nums text-white">
                    #{position + 1}
                  </span>
                  {item.mobileImage && (
                    <img
                      src={item.mobileImage}
                      alt=""
                      title="Mobile image"
                      loading="lazy"
                      className="absolute bottom-3 right-3 h-20 w-14 rounded-md border-2 border-white object-cover shadow"
                    />
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={shown ? 'success' : 'neutral'} dot>{shown ? 'Shown' : 'Hidden'}</Badge>
                      {!item.mobileImage && <Badge tone="neutral">Phones use the main image</Badge>}
                    </div>
                    <p className="mt-2 truncate font-semibold text-heading" title={title}>{title}</p>
                    {item.subtitle?.en && <p className="line-clamp-2 text-sm text-secondary-text">{item.subtitle.en}</p>}
                    <p className="mt-1 truncate font-mono text-xs text-muted-text" title={item.href}>{item.href}</p>
                  </div>
                  <div className="mt-auto flex items-center gap-1 border-t border-border-default pt-3">
                    <Button size="sm" variant="ghost" icon="eye" loading={toggling === item._id} onClick={() => void toggleActive(item)}>
                      {shown ? 'Hide' : 'Show'}
                    </Button>
                    <span className="flex-1" />
                    <IconButton icon="pencil" variant="ghost" size="sm" label={`Edit ${title}`} onClick={() => open({ id: item._id, draft: fromItem(item) })} />
                    <IconButton icon="trash" variant="ghost" size="sm" label={`Delete ${title}`} onClick={() => void remove(item)} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(editing)}
        title={editing?.id ? 'Edit card' : 'Add card'}
        description="Enter text in English; the other languages are translated on save."
        onClose={() => setEditing(null)}
        closeOnBackdrop={false}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form="rail-form" loading={creating || updating} loadingText="Saving…">
              Save card
            </Button>
          </>
        }
      >
        {draft ? (
          <form
            id="rail-form"
            noValidate
            className="space-y-6"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            {submitted && Object.keys(errors).length > 0 && (
              <Alert tone="danger" title="Some fields need attention">{Object.values(errors).join(' · ')}</Alert>
            )}
            <section className="space-y-4" aria-labelledby="rail-images">
              <h3 id="rail-images" className="text-eyebrow">Images</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <ImageField label="Card image (required)" guide="railDesktop" url={draft.image} onChange={(image) => patch({ image })} />
                  {shownErrors.image && <p className="mt-1 text-sm text-error">{shownErrors.image}</p>}
                </div>
                <ImageField label="Mobile image" guide="railMobile" url={draft.mobileImage} onChange={(mobileImage) => patch({ mobileImage })} />
              </div>
            </section>
            <section className="space-y-4 border-t border-border-default pt-5" aria-labelledby="rail-text">
              <h3 id="rail-text" className="text-eyebrow">Text and link</h3>
              <div>
                <BilingualInput label="Title" required value={draft.title} onChange={(title) => patch({ title })} />
                {shownErrors.title && <p className="mt-1 text-sm text-error">{shownErrors.title}</p>}
              </div>
              <BilingualInput label="Subtitle" value={draft.subtitle} onChange={(subtitle) => patch({ subtitle })} />
              <FormField
                label="Links to"
                htmlFor="rail-href"
                required
                error={shownErrors.href}
                hint="A page on this site, e.g. /catalogue?category=bags"
              >
                <FormInput
                  id="rail-href"
                  value={draft.href}
                  placeholder="/catalogue?category=bags"
                  aria-invalid={Boolean(shownErrors.href) || undefined}
                  onChange={(event) => patch({ href: event.target.value })}
                />
              </FormField>
            </section>
            <section className="grid gap-4 border-t border-border-default pt-5 sm:grid-cols-2" aria-label="Publishing">
              <FormField label="Order" htmlFor="rail-order" hint="Lower numbers show first.">
                <FormInput
                  id="rail-order"
                  type="number"
                  min={0}
                  max={10000}
                  step={1}
                  value={draft.sortOrder}
                  onChange={(event) => patch({ sortOrder: Math.min(10000, Math.max(0, Math.trunc(Number(event.target.value) || 0))) })}
                />
              </FormField>
              <label className="flex items-center gap-2 self-center text-sm text-heading sm:pt-6">
                <input type="checkbox" className="h-4 w-4" checked={draft.isActive} onChange={(event) => patch({ isActive: event.target.checked })} />
                Show on the home page
              </label>
            </section>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
