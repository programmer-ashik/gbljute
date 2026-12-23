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
  useCreateCertificateMutation,
  useDeleteCertificateMutation,
  useGetCertificatesQuery,
  useUpdateCertificateMutation,
} from '@/services/api';
import type { Certificate, LocalizedText } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField } from './cmsForm';
import { emptyText } from './cmsUtils';

type Draft = {
  image: string;
  title: LocalizedText;
  issuer: LocalizedText;
  description: LocalizedText;
  sortOrder: number;
  isActive: boolean;
};

const emptyDraft = (sortOrder = 0): Draft => ({
  image: '',
  title: emptyText(),
  issuer: emptyText(),
  description: emptyText(),
  sortOrder,
  isActive: true,
});

const fromItem = (item: Certificate): Draft => ({
  image: item.image || '',
  title: item.title ?? emptyText(),
  issuer: item.issuer ?? emptyText(),
  description: item.description ?? emptyText(),
  sortOrder: item.sortOrder ?? 0,
  isActive: item.isActive !== false,
});

export function CertificatesPage() {
  const { data, isLoading, isError, refetch } = useGetCertificatesQuery();
  const [createItem, { isLoading: creating }] = useCreateCertificateMutation();
  const [updateItem, { isLoading: updating }] = useUpdateCertificateMutation();
  const [deleteItem] = useDeleteCertificateMutation();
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
  const titleMissing = Boolean(draft) && !draft?.title.en.trim();

  const patch = (next: Partial<Draft>) =>
    setEditing((current) => current && { ...current, draft: { ...current.draft, ...next } });

  const open = (value: { id?: string; draft: Draft }) => {
    setSubmitted(false);
    setEditing(value);
  };

  const save = async () => {
    if (!editing) return;
    setSubmitted(true);
    if (titleMissing) return;
    try {
      if (editing.id) await updateItem({ id: editing.id, body: editing.draft }).unwrap();
      else await createItem(editing.draft).unwrap();
      toast.success('Certificate saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save certificate'));
    }
  };

  const toggleActive = async (item: Certificate) => {
    setToggling(item._id);
    try {
      await updateItem({ id: item._id, body: { isActive: item.isActive === false } }).unwrap();
      toast.success(item.isActive === false ? 'Certificate shown on the website' : 'Certificate hidden');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update certificate'));
    } finally {
      setToggling(null);
    }
  };

  const remove = async (item: Certificate) => {
    const ok = await confirm({
      title: 'Delete this certificate?',
      message: `“${item.title?.en || 'Untitled'}” is removed from the website and cannot be restored. To take it down for now, hide it instead.`,
      confirmLabel: 'Delete certificate',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteItem(item._id).unwrap();
      toast.success('Certificate deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete certificate'));
    }
  };

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Certifications"
        hint="Certificates shown on the home page. Add only certificates the company currently holds, with the issuing body and a readable copy: buyers check them."
        action={<Button icon="plus" onClick={() => open({ draft: emptyDraft(nextOrder) })}>Add certificate</Button>}
      />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load certificates"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        />
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="surface-card space-y-3 p-4">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        !isError && (
          <div className="surface-card">
            <EmptyState
              icon="award"
              title="No certificates yet"
              description="Add certificates such as quality, social or environmental standards the company holds."
              action={<Button icon="plus" onClick={() => open({ draft: emptyDraft(0) })}>Add certificate</Button>}
            />
          </div>
        )
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const shown = item.isActive !== false;
            const title = item.title?.en || 'Untitled';
            return (
              <li key={item._id} className={`surface-card flex flex-col p-4 ${shown ? '' : 'opacity-80'}`}>
                <div className="flex h-28 items-center justify-center rounded-lg bg-surface-foreground p-3">
                  {item.image ? (
                    <img src={item.image} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <Icon name="award" size={28} className="text-muted-text" />
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge tone={shown ? 'success' : 'neutral'} dot>{shown ? 'Shown' : 'Hidden'}</Badge>
                  {!item.image && <Badge tone="warning">No image</Badge>}
                </div>
                <p className="mt-2 font-semibold text-heading">{title}</p>
                {item.issuer?.en && <p className="text-sm text-secondary-text">{item.issuer.en}</p>}
                <div className="mt-auto flex items-center gap-1 border-t border-border-default pt-3">
                  <Button size="sm" variant="ghost" icon="eye" loading={toggling === item._id} onClick={() => void toggleActive(item)}>
                    {shown ? 'Hide' : 'Show'}
                  </Button>
                  <span className="flex-1" />
                  <IconButton icon="pencil" variant="ghost" size="sm" label={`Edit ${title}`} onClick={() => open({ id: item._id, draft: fromItem(item) })} />
                  <IconButton icon="trash" variant="ghost" size="sm" label={`Delete ${title}`} onClick={() => void remove(item)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(editing)}
        title={editing?.id ? 'Edit certificate' : 'Add certificate'}
        description="Enter text in English; the other languages are translated on save."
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
            <Button type="submit" form="certificate-form" loading={creating || updating} loadingText="Saving…">
              Save certificate
            </Button>
          </>
        }
      >
        {draft ? (
          <form
            id="certificate-form"
            noValidate
            className="grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)]"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <ImageField label="Certificate image" guide="certificate" url={draft.image} onChange={(image) => patch({ image })} />
            <div className="space-y-4">
              <div>
                <BilingualInput label="Certificate name" required value={draft.title} onChange={(title) => patch({ title })} />
                {submitted && titleMissing && <p className="mt-1 text-sm text-error">Enter the English name.</p>}
              </div>
              <BilingualInput label="Issued by" value={draft.issuer} onChange={(issuer) => patch({ issuer })} hint="The certification or standards body." />
              <BilingualInput label="Description" textarea value={draft.description} onChange={(description) => patch({ description })} />
              <FormField label="Order" htmlFor="certificate-order" hint="Lower numbers show first.">
                <FormInput
                  id="certificate-order"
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
