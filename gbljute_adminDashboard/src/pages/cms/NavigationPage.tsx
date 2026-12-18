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
import { getErrorMessage } from '@/utils';
import {
  useCreateNavItemMutation,
  useDeleteNavItemMutation,
  useGetNavItemsQuery,
  useUpdateNavItemMutation,
} from '@/services/api';
import type { LocalizedText } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader } from './cmsForm';
import { emptyText, isSafeLink } from './cmsUtils';

type Draft = {
  label: LocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
  openInNewTab: boolean;
};

const emptyDraft = (sortOrder = 0): Draft => ({
  label: emptyText(),
  href: '/',
  sortOrder,
  isActive: true,
  openInNewTab: false,
});

const isExternal = (href: string) => /^https:\/\//i.test(href);

export function NavigationPage() {
  const { data, isLoading, isError, refetch } = useGetNavItemsQuery();
  const [createItem, { isLoading: creating }] = useCreateNavItemMutation();
  const [updateItem, { isLoading: updating }] = useUpdateNavItemMutation();
  const [deleteItem] = useDeleteNavItemMutation();
  const confirm = useConfirm();
  const items = useMemo(
    () => [...(data?.data ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [data],
  );
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const draft = editing?.draft;
  const labelMissing = !draft?.label.en.trim();
  const hrefInvalid = !isSafeLink(draft?.href ?? '');
  const saving = creating || updating;

  const patch = (next: Partial<Draft>) => setEditing((current) => current && { ...current, draft: { ...current.draft, ...next } });

  const open = (value: { id?: string; draft: Draft }) => {
    setSubmitted(false);
    setEditing(value);
  };

  const save = async () => {
    if (!editing) return;
    setSubmitted(true);
    if (labelMissing || hrefInvalid) return;
    const body = { ...editing.draft, href: editing.draft.href.trim() };
    try {
      if (editing.id) await updateItem({ id: editing.id, body }).unwrap();
      else await createItem(body).unwrap();
      toast.success('Menu link saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the menu link'));
    }
  };

  const remove = async (id: string, label: string) => {
    const ok = await confirm({
      title: 'Delete this menu link?',
      message: `“${label || 'Untitled'}” is removed from the website header straight away. To hide it for now, edit it and switch off “Show in menu” instead.`,
      confirmLabel: 'Delete link',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteItem(id).unwrap();
      toast.success('Menu link deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete the menu link'));
    }
  };

  const nextOrder = items.length ? Math.max(...items.map((item) => item.sortOrder ?? 0)) + 1 : 0;

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Navigation"
        hint="The menu in the website header, in order. Enter labels in English; the other languages are translated on save."
        action={
          <Button icon="plus" onClick={() => open({ draft: emptyDraft(nextOrder) })}>
            Add link
          </Button>
        }
      />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load the menu"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        />
      )}

      {isLoading ? (
        <TableSkeleton rows={4} columns={5} label="Loading menu links…" />
      ) : (
      <TableContainer label="Menu links">
        <Table>
          <thead>
            <tr>
              <Th className="w-16">Order</Th>
              <Th>Label</Th>
              <Th>Links to</Th>
              <Th>Status</Th>
              <Th align="right"><span className="sr-only">Actions</span></Th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <TableEmpty
                colSpan={5}
                icon="menu"
                title="No menu links yet"
                description="Add the pages buyers should reach from the header, such as Products, Catalogue, Blog and Contact."
              />
            ) : (
              items.map((item) => {
                const translated = (['es', 'nl', 'de', 'ar'] as const).filter((code) => item.label?.[code]?.trim()).length;
                return (
                  <tr key={item._id}>
                    <Td className="tabular-nums text-secondary-text">{item.sortOrder}</Td>
                    <Td>
                      <span className="font-medium text-heading">{item.label?.en || 'Untitled'}</span>
                      <span className="block text-xs text-muted-text">
                        {translated === 4 ? 'All 5 languages' : `${translated + 1} of 5 languages`}
                      </span>
                    </Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-secondary-text">
                        {item.href}
                        {(item.openInNewTab || isExternal(item.href)) && (
                          <Icon name="externalLink" size={13} title="Opens in a new tab or another site" />
                        )}
                      </span>
                    </Td>
                    <Td>
                      <Badge tone={item.isActive ? 'success' : 'neutral'} dot>
                        {item.isActive ? 'Shown' : 'Hidden'}
                      </Badge>
                    </Td>
                    <Td align="right">
                      <div className="inline-flex gap-1">
                        <IconButton
                          icon="pencil"
                          variant="ghost"
                          size="sm"
                          label={`Edit ${item.label?.en || 'link'}`}
                          onClick={() =>
                            open({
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
                        />
                        <IconButton
                          icon="trash"
                          variant="ghost"
                          size="sm"
                          label={`Delete ${item.label?.en || 'link'}`}
                          onClick={() => void remove(item._id, item.label?.en ?? '')}
                        />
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
        title={editing?.id ? 'Edit menu link' : 'Add menu link'}
        onClose={() => setEditing(null)}
        closeOnBackdrop={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button form="nav-form" type="submit" loading={saving} loadingText="Saving…">
              Save link
            </Button>
          </>
        }
      >
        {draft ? (
          <form
            id="nav-form"
            className="space-y-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <BilingualInput
              label="Menu label"
              required
              value={draft.label}
              onChange={(label) => patch({ label })}
            />
            {submitted && labelMissing && <p className="-mt-2 text-sm text-error">Enter the English label.</p>}
            <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
              <FormField
                label="Links to"
                htmlFor="nav-href"
                required
                hint="A site path such as /contact, or a full https:// address."
                error={submitted && hrefInvalid ? 'Use a path starting with / or an https:// address' : undefined}
              >
                <FormInput
                  id="nav-href"
                  value={draft.href}
                  placeholder="/contact"
                  aria-invalid={(submitted && hrefInvalid) || undefined}
                  onChange={(event) => patch({ href: event.target.value })}
                />
              </FormField>
              <FormField label="Order" htmlFor="nav-order" hint="Lower comes first.">
                <FormInput
                  id="nav-order"
                  type="number"
                  min={0}
                  step={1}
                  value={draft.sortOrder}
                  onChange={(event) => patch({ sortOrder: Math.max(0, Math.trunc(Number(event.target.value) || 0)) })}
                />
              </FormField>
            </div>
            <div className="space-y-2 rounded-lg border border-border-default p-3">
              <label className="flex items-center gap-2 text-sm text-heading">
                <input type="checkbox" className="h-4 w-4" checked={draft.isActive} onChange={(event) => patch({ isActive: event.target.checked })} />
                Show in menu
              </label>
              <label className="flex items-center gap-2 text-sm text-heading">
                <input type="checkbox" className="h-4 w-4" checked={draft.openInNewTab} onChange={(event) => patch({ openInNewTab: event.target.checked })} />
                Open in a new tab
              </label>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
