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
  useCreatePartnerMutation,
  useDeletePartnerMutation,
  useGetPartnersQuery,
  useUpdatePartnerMutation,
} from '@/services/api';
import type { LocalizedText, Partner } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField } from './cmsForm';
import { emptyText, isSafeLink } from './cmsUtils';

type Draft = {
  image: string;
  name: LocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
};

const emptyDraft = (sortOrder = 0): Draft => ({
  image: '',
  name: emptyText(),
  href: '',
  sortOrder,
  isActive: true,
});

const fromItem = (item: Partner): Draft => ({
  image: item.image || '',
  name: item.name ?? emptyText(),
  href: item.href || '',
  sortOrder: item.sortOrder ?? 0,
  isActive: item.isActive !== false,
});

function validate(draft: Draft) {
  const errors: Partial<Record<'image' | 'name' | 'href', string>> = {};
  if (!draft.image) errors.image = 'Upload the partner logo';
  if (!draft.name.en.trim()) errors.name = 'Enter the partner name';
  if (draft.href.trim() && !isSafeLink(draft.href)) errors.href = 'Use a full https:// address';
  return errors;
}

export function PartnersPage() {
  const { data, isLoading, isError, refetch } = useGetPartnersQuery();
  const [createItem, { isLoading: creating }] = useCreatePartnerMutation();
  const [updateItem, { isLoading: updating }] = useUpdatePartnerMutation();
  const [deleteItem] = useDeletePartnerMutation();
  const confirm = useConfirm();
  const items = useMemo(
    () => [...(data?.data ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [data],
  );
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  const nextOrder = items.length ? Math.max(...items.map((item) => item.sortOrder ?? 0)) + 1 : 0;
  const draft = editing?.draft;
  const errors = draft ? validate(draft) : {};
  const shownErrors = submitted ? errors : {};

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
      toast.success('Partner saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save partner'));
    }
  };

  const toggleActive = async (item: Partner) => {
    setToggling(item._id);
    try {
      await updateItem({ id: item._id, body: { isActive: item.isActive === false } }).unwrap();
      toast.success(item.isActive === false ? 'Partner shown on the website' : 'Partner hidden');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update partner'));
    } finally {
      setToggling(null);
    }
  };

  const remove = async (item: Partner) => {
    const ok = await confirm({
      title: 'Delete this partner?',
      message: `“${item.name?.en || 'Untitled'}” is removed from the website and cannot be restored. To take it down for now, hide it instead.`,
      confirmLabel: 'Delete partner',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteItem(item._id).unwrap();
      toast.success('Partner deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete partner'));
    }
  };

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Trusted partners"
        hint="Partner logos shown on the home page after the certifications. Show a logo only with the partner's permission."
        action={<Button icon="plus" onClick={() => open({ draft: emptyDraft(nextOrder) })}>Add partner</Button>}
      />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load partners"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        />
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="surface-card space-y-3 p-4">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        !isError && (
          <div className="surface-card">
            <EmptyState
              icon="handshake"
              title="No partners yet"
              description="Add the logos of companies you work with."
              action={<Button icon="plus" onClick={() => open({ draft: emptyDraft(0) })}>Add partner</Button>}
            />
          </div>
        )
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => {
            const shown = item.isActive !== false;
            const name = item.name?.en || 'Untitled';
            return (
              <li key={item._id} className={`surface-card flex flex-col p-4 ${shown ? '' : 'opacity-80'}`}>
                <div className="flex h-20 items-center justify-center rounded-lg bg-surface-foreground p-3">
                  {item.image ? (
                    <img src={item.image} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <Icon name="image" size={24} className="text-muted-text" />
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate font-medium text-heading" title={name}>{name}</p>
                  <Badge tone={shown ? 'success' : 'neutral'} dot>{shown ? 'Shown' : 'Hidden'}</Badge>
                </div>
                {item.href && (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 inline-flex min-w-0 items-center gap-1 truncate text-xs text-secondary-text hover:underline"
                  >
                    <span className="truncate">{item.href.replace(/^https?:\/\//, '')}</span>
                    <Icon name="externalLink" size={12} className="shrink-0" />
                  </a>
                )}
                <div className="mt-auto flex items-center gap-1 border-t border-border-default pt-3">
                  <Button size="sm" variant="ghost" icon="eye" loading={toggling === item._id} onClick={() => void toggleActive(item)}>
                    {shown ? 'Hide' : 'Show'}
                  </Button>
                  <span className="flex-1" />
                  <IconButton icon="pencil" variant="ghost" size="sm" label={`Edit ${name}`} onClick={() => open({ id: item._id, draft: fromItem(item) })} />
                  <IconButton icon="trash" variant="ghost" size="sm" label={`Delete ${name}`} onClick={() => void remove(item)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(editing)}
        title={editing?.id ? 'Edit partner' : 'Add partner'}
        onClose={() => setEditing(null)}
        closeOnBackdrop={false}
        size="lg"
        footer={
          <>
            <label className="mr-auto flex items-center gap-2 text-sm text-heading">
              <input type="checkbox" className="h-4 w-4" checked={draft?.isActive ?? true} onChange={(event) => patch({ isActive: event.target.checked })} />
              Show on the website
            </label>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form="partner-form" loading={creating || updating} loadingText="Saving…">
              Save partner
            </Button>
          </>
        }
      >
        {draft ? (
          <form
            id="partner-form"
            noValidate
            className="grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)]"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <div>
              <ImageField label="Logo (required)" guide="partnerLogo" url={draft.image} onChange={(image) => patch({ image })} />
              {shownErrors.image && <p className="mt-1 text-sm text-error">{shownErrors.image}</p>}
            </div>
            <div className="space-y-4">
              <div>
                <BilingualInput label="Partner name" required value={draft.name} onChange={(name) => patch({ name })} hint="Also used as the logo's alt text." />
                {shownErrors.name && <p className="mt-1 text-sm text-error">{shownErrors.name}</p>}
              </div>
              <FormField label="Website" htmlFor="partner-href" error={shownErrors.href} hint="Optional. Full address, e.g. https://example.com">
                <FormInput
                  id="partner-href"
                  type="url"
                  inputMode="url"
                  value={draft.href}
                  placeholder="https://"
                  aria-invalid={Boolean(shownErrors.href) || undefined}
                  onChange={(event) => patch({ href: event.target.value })}
                />
              </FormField>
              <FormField label="Order" htmlFor="partner-order" hint="Lower numbers show first.">
                <FormInput
                  id="partner-order"
                  type="number"
                  step={1}
                  value={draft.sortOrder}
                  onChange={(event) => patch({ sortOrder: Math.trunc(Number(event.target.value) || 0) })}
                />
              </FormField>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
