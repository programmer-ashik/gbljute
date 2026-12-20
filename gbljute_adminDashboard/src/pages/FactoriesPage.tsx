import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCreateSupplierMutation,
  useDeleteSupplierMutation,
  useGetSuppliersQuery,
  useUpdateSupplierMutation,
} from '@/services/api';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import {
  Alert,
  Badge,
  Button,
  Card,
  HeadlessMultiSelect,
  IconButton,
  Modal,
  PageHeader,
  SkeletonText,
  Table,
  TableContainer,
  TableEmpty,
  Td,
  Th,
  useConfirm,
} from '@/components/ui';
import { EditOnly } from '@/components/auth/ReadOnly';
import { useCategoryOptions } from '@/components/sourcing/useCategoryOptions';
import { getErrorMessage } from '@/utils';
import type { Supplier, SupplierInput } from '@/types';

interface Draft {
  name: string;
  contactName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  country: string;
  categories: string[];
  notes: string;
  active: boolean;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const categoryId = (entry: Supplier['categories'][number]) => (typeof entry === 'string' ? entry : entry._id);
const categoryName = (entry: Supplier['categories'][number]) => (typeof entry === 'string' ? '' : entry.name);

const toDraft = (supplier: Supplier | null): Draft => ({
  name: supplier?.name ?? '',
  contactName: supplier?.contactName ?? '',
  phone: supplier?.phone ?? '',
  whatsapp: supplier?.whatsapp ?? '',
  email: supplier?.email ?? '',
  address: supplier?.address ?? '',
  country: supplier?.country ?? 'Bangladesh',
  categories: supplier?.categories.map(categoryId) ?? [],
  notes: supplier?.notes ?? '',
  active: supplier?.active ?? true,
});

const toInput = (draft: Draft): SupplierInput => ({
  name: draft.name.trim(),
  contactName: draft.contactName.trim(),
  phone: draft.phone.trim(),
  whatsapp: draft.whatsapp.trim(),
  email: draft.email.trim(),
  address: draft.address.trim(),
  country: draft.country.trim() || 'Bangladesh',
  categories: draft.categories,
  notes: draft.notes.trim(),
  active: draft.active,
});

/** Factories we ask for prices. Private: buyers never see this list. */
export function FactoriesPage() {
  const { data, isLoading, isError, refetch } = useGetSuppliersQuery();
  const [deleteSupplier] = useDeleteSupplierMutation();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<{ supplier: Supplier | null } | null>(null);
  const suppliers = useMemo(() => data?.data ?? [], [data]);

  const remove = async (supplier: Supplier) => {
    const ok = await confirm({
      title: `Delete ${supplier.name}?`,
      message: 'A factory that is already on a price request cannot be deleted; mark it inactive instead.',
      confirmLabel: 'Delete factory',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteSupplier(supplier._id).unwrap();
      toast.success(`${supplier.name} deleted`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete the factory'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Factories"
        description="Factories you ask for prices. Only staff with the Factories permission see this; buyers never do."
        breadcrumbs={[{ label: 'Sourcing' }, { label: 'Factories' }]}
        actions={
          <EditOnly>
            <Button icon="plus" onClick={() => setEditing({ supplier: null })}>Add factory</Button>
          </EditOnly>
        }
      />

      {isError && (
        <Alert tone="danger" title="Could not load the factories" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}>
          Check your connection and try again.
        </Alert>
      )}

      <Card>
        {isLoading ? (
          <div className="p-6"><SkeletonText lines={5} /></div>
        ) : (
          <TableContainer label="Factories">
            <Table>
              <thead>
                <tr>
                  <Th>Factory</Th>
                  <Th>Contact</Th>
                  <Th>Makes</Th>
                  <Th>Status</Th>
                  <Th align="right"><span className="sr-only">Actions</span></Th>
                </tr>
              </thead>
              <tbody>
                {suppliers.length === 0 ? (
                  <TableEmpty colSpan={5} icon="package" title="No factories yet" description="Add the factories you buy from, then send them price requests." />
                ) : (
                  suppliers.map((supplier) => (
                    <tr key={supplier._id}>
                      <Td>
                        <p className="font-medium text-heading">{supplier.name}</p>
                        <p className="text-xs text-muted-text">{supplier.country}</p>
                      </Td>
                      <Td className="text-sm text-secondary-text">
                        {supplier.contactName && <p className="text-primaryText">{supplier.contactName}</p>}
                        {supplier.whatsapp && <p>WhatsApp {supplier.whatsapp}</p>}
                        {supplier.phone && supplier.phone !== supplier.whatsapp && <p>{supplier.phone}</p>}
                        {supplier.email && <p>{supplier.email}</p>}
                      </Td>
                      <Td className="text-sm text-secondary-text">
                        {supplier.categories.map(categoryName).filter(Boolean).join(', ') || <span className="text-muted-text">Not set</span>}
                      </Td>
                      <Td>
                        <Badge tone={supplier.active ? 'success' : 'neutral'}>{supplier.active ? 'Active' : 'Inactive'}</Badge>
                      </Td>
                      <Td align="right">
                        <EditOnly>
                          <div className="inline-flex gap-1">
                            <IconButton icon="pencil" variant="ghost" size="sm" label={`Edit ${supplier.name}`} onClick={() => setEditing({ supplier })} />
                            <IconButton icon="trash" variant="ghost" size="sm" label={`Delete ${supplier.name}`} onClick={() => void remove(supplier)} />
                          </div>
                        </EditOnly>
                      </Td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {editing && <FactoryEditor supplier={editing.supplier} onClose={() => setEditing(null)} />}
    </div>
  );
}

function FactoryEditor({ supplier, onClose }: { supplier: Supplier | null; onClose: () => void }) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(supplier));
  const [submitted, setSubmitted] = useState(false);
  const [createSupplier, { isLoading: creating }] = useCreateSupplierMutation();
  const [updateSupplier, { isLoading: updating }] = useUpdateSupplierMutation();
  const categoryOptions = useCategoryOptions();
  const saving = creating || updating;
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const errors = {
    name: draft.name.trim().length >= 2 ? undefined : 'Enter the factory name',
    email: !draft.email.trim() || EMAIL.test(draft.email.trim()) ? undefined : 'Enter a valid email or leave it empty',
  };
  const invalid = Boolean(errors.name || errors.email);
  const show = (value?: string) => (submitted ? value : undefined);

  const save = async () => {
    setSubmitted(true);
    if (invalid) return;
    try {
      if (supplier) await updateSupplier({ id: supplier._id, body: toInput(draft) }).unwrap();
      else await createSupplier(toInput(draft)).unwrap();
      toast.success(supplier ? `${draft.name.trim()} saved` : `${draft.name.trim()} added`);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the factory'));
    }
  };

  return (
    <Modal
      open
      size="xl"
      title={supplier ? `Edit ${supplier.name}` : 'Add factory'}
      onClose={onClose}
      closeOnBackdrop={false}
      footer={
        <>
          {submitted && invalid && <span className="mr-auto text-sm text-error" role="alert">Fix the highlighted fields</span>}
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={() => void save()} loading={saving} loadingText="Saving…">{supplier ? 'Save factory' : 'Add factory'}</Button>
        </>
      }
    >
      <form noValidate className="space-y-5" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Factory name" htmlFor="f-name" error={show(errors.name)} required>
            <FormInput id="f-name" value={draft.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} />
          </FormField>
          <FormField label="Contact person" htmlFor="f-contact">
            <FormInput id="f-contact" value={draft.contactName} maxLength={120} onChange={(e) => set({ contactName: e.target.value })} />
          </FormField>
          <FormField label="WhatsApp" htmlFor="f-whatsapp">
            <FormInput id="f-whatsapp" value={draft.whatsapp} maxLength={40} inputMode="tel" placeholder="+880 …" onChange={(e) => set({ whatsapp: e.target.value })} />
          </FormField>
          <FormField label="Phone" htmlFor="f-phone">
            <FormInput id="f-phone" value={draft.phone} maxLength={40} inputMode="tel" onChange={(e) => set({ phone: e.target.value })} />
          </FormField>
          <FormField label="Email" htmlFor="f-email" error={show(errors.email)}>
            <FormInput id="f-email" type="email" value={draft.email} maxLength={160} onChange={(e) => set({ email: e.target.value })} />
          </FormField>
          <FormField label="Country" htmlFor="f-country">
            <FormInput id="f-country" value={draft.country} maxLength={80} onChange={(e) => set({ country: e.target.value })} />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Address" htmlFor="f-address">
              <FormTextarea id="f-address" rows={2} value={draft.address} maxLength={400} onChange={(e) => set({ address: e.target.value })} />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="What they make" hint="Categories this factory can quote for.">
              <HeadlessMultiSelect aria-label="What they make" placeholder="Select categories" value={draft.categories} options={categoryOptions} onChange={(categories) => set({ categories })} />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="Notes" htmlFor="f-notes" hint="Private: quality, capacity, payment terms…">
              <FormTextarea id="f-notes" rows={3} value={draft.notes} maxLength={2000} onChange={(e) => set({ notes: e.target.value })} />
            </FormField>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-primaryText">
          <input type="checkbox" className="h-4 w-4" checked={draft.active} onChange={(e) => set({ active: e.target.checked })} />
          Active (can be added to new price requests)
        </label>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
