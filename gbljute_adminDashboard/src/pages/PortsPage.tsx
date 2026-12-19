import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCreatePortMutation,
  useDeletePortMutation,
  useGetPortsQuery,
  useUpdatePortMutation,
} from '@/services/api';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import {
  Alert,
  Badge,
  Button,
  Card,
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
import { getErrorMessage } from '@/utils';
import type { Port, PortChargeBasis, PortInput } from '@/types';

const BASIS_LABEL: Record<PortChargeBasis, string> = {
  shipment: 'per shipment',
  cbm: 'per m³',
  carton: 'per carton',
  twentyFoot: "per 20′ container",
  fortyFoot: "per 40′ container",
  fortyHighCube: "per 40′ HC container",
};
const BASES = Object.keys(BASIS_LABEL) as PortChargeBasis[];
const LOCODE = /^[A-Z]{2}[A-Z0-9]{3}$/;
const MAX_CHARGES = 30;

type Label = Port['charges'][number]['label'];
interface ChargeRow {
  id: number;
  label: Label;
  basis: PortChargeBasis;
  amount: string;
}
interface Draft {
  name: string;
  code: string;
  city: string;
  country: string;
  currency: 'EUR' | 'USD';
  note: NonNullable<Port['note']> & { en: string };
  active: boolean;
  isDefault: boolean;
  sortOrder: string;
  charges: ChargeRow[];
}

let rowId = 0;
const nextId = () => ++rowId;

const emptyDraft = (): Draft => ({
  name: '',
  code: '',
  city: '',
  country: 'Bangladesh',
  currency: 'EUR',
  note: { en: '' },
  active: true,
  isDefault: false,
  sortOrder: '0',
  charges: [],
});

const toDraft = (port: Port): Draft => ({
  name: port.name,
  code: port.code ?? '',
  city: port.city ?? '',
  country: port.country,
  currency: port.currency,
  note: { ...(port.note ?? {}), en: port.note?.en ?? '' },
  active: port.active,
  isDefault: port.isDefault,
  sortOrder: String(port.sortOrder ?? 0),
  charges: port.charges.map((charge) => ({ id: nextId(), label: { ...charge.label }, basis: charge.basis, amount: String(charge.amount) })),
});

const amountError = (value: string) => {
  if (value.trim() === '') return 'Enter an amount';
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 && amount <= 1_000_000 ? undefined : 'Enter 0 or more';
};

function draftErrors(draft: Draft) {
  const code = draft.code.trim().toUpperCase();
  return {
    name: draft.name.trim().length >= 2 ? undefined : 'Enter the port name',
    code: !code || LOCODE.test(code) ? undefined : 'Use a 5-character UN/LOCODE, e.g. BDCGP',
    country: draft.country.trim().length >= 2 ? undefined : 'Enter the country',
    sortOrder: /^\d{1,5}$/.test(draft.sortOrder.trim()) ? undefined : 'Enter a whole number',
    charges: draft.charges.map((row) => ({
      label: row.label.en.trim() ? undefined : 'Name the charge',
      amount: amountError(row.amount),
    })),
  };
}

const hasErrors = (errors: ReturnType<typeof draftErrors>) =>
  Boolean(errors.name || errors.code || errors.country || errors.sortOrder || errors.charges.some((row) => row.label || row.amount));

const toInput = (draft: Draft): PortInput => ({
  name: draft.name.trim(),
  code: draft.code.trim().toUpperCase(),
  city: draft.city.trim(),
  country: draft.country.trim(),
  currency: draft.currency,
  note: { ...draft.note, en: draft.note.en.trim() },
  active: draft.active,
  isDefault: draft.active && draft.isDefault,
  sortOrder: Number(draft.sortOrder.trim()),
  charges: draft.charges.map((row) => ({ label: { ...row.label, en: row.label.en.trim() }, basis: row.basis, amount: Number(row.amount) })),
});

/** Loading ports buyers choose on a quotation, each with its own charges. */
export function PortsPage() {
  const { data, isLoading, isError, refetch } = useGetPortsQuery();
  const [deletePort] = useDeletePortMutation();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<{ port: Port | null } | null>(null);

  const ports = useMemo(
    () => [...(data?.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [data],
  );

  const remove = async (port: Port) => {
    const ok = await confirm({
      title: `Delete ${port.name}?`,
      message: 'Buyers can no longer choose this port. Quotations that already use it keep their copy of the charges.',
      confirmLabel: 'Delete port',
      danger: true,
    });
    if (!ok) return;
    try {
      await deletePort(port._id).unwrap();
      toast.success(`${port.name} deleted`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete the port'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loading ports"
        description="Ports buyers can ship from. A port's charges are added to quotation totals exactly as you enter them here."
        breadcrumbs={[{ label: 'Settings' }, { label: 'Loading ports' }]}
        actions={
          <EditOnly>
            <Button icon="plus" onClick={() => setEditing({ port: null })}>Add port</Button>
          </EditOnly>
        }
      />

      <Alert tone="info" title="Use confirmed charges only">
        Enter charges from your forwarder's or terminal's current tariff. Container charges apply only to
        quotations for that container type; LCL shipments pay the shipment, m³ and carton charges.
      </Alert>

      {isError && (
        <Alert
          tone="danger"
          title="Could not load the ports"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        >
          Check your connection and try again.
        </Alert>
      )}

      <Card>
        {isLoading ? (
          <div className="p-6"><SkeletonText lines={5} /></div>
        ) : (
          <TableContainer label="Loading ports">
            <Table>
              <thead>
                <tr>
                  <Th>Port</Th>
                  <Th>Country</Th>
                  <Th>Charges</Th>
                  <Th>Status</Th>
                  <Th align="right"><span className="sr-only">Actions</span></Th>
                </tr>
              </thead>
              <tbody>
                {ports.length === 0 ? (
                  <TableEmpty
                    colSpan={5}
                    icon="ship"
                    title="No loading ports yet"
                    description="Add the ports you ship from. Until then, quotations show FOB prices without port charges."
                  />
                ) : (
                  ports.map((port) => (
                    <tr key={port._id}>
                      <Td>
                        <p className="font-medium text-heading">{port.name}</p>
                        {port.code && <p className="font-mono text-xs text-muted-text">{port.code}</p>}
                      </Td>
                      <Td className="text-secondary-text">{[port.city, port.country].filter(Boolean).join(', ')}</Td>
                      <Td>
                        {port.charges.length === 0 ? (
                          <span className="text-muted-text">None</span>
                        ) : (
                          <ul className="space-y-0.5 text-sm">
                            {port.charges.slice(0, 3).map((charge, index) => (
                              <li key={index} className="text-secondary-text">
                                <span className="text-primaryText">{charge.label.en}</span>{' '}
                                <span className="tabular-nums">{charge.amount.toFixed(2)} {port.currency}</span>{' '}
                                {BASIS_LABEL[charge.basis]}
                              </li>
                            ))}
                            {port.charges.length > 3 && (
                              <li className="text-xs text-muted-text">and {port.charges.length - 3} more</li>
                            )}
                          </ul>
                        )}
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge tone={port.active ? 'success' : 'neutral'}>{port.active ? 'Offered' : 'Hidden'}</Badge>
                          {port.isDefault && <Badge tone="brand">Default</Badge>}
                        </div>
                      </Td>
                      <Td align="right">
                        <EditOnly>
                          <div className="inline-flex gap-1">
                            <IconButton icon="pencil" variant="ghost" size="sm" label={`Edit ${port.name}`} onClick={() => setEditing({ port })} />
                            <IconButton icon="trash" variant="ghost" size="sm" label={`Delete ${port.name}`} onClick={() => void remove(port)} />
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

      {editing && <PortEditor port={editing.port} onClose={() => setEditing(null)} />}
    </div>
  );
}

function PortEditor({ port, onClose }: { port: Port | null; onClose: () => void }) {
  const [draft, setDraft] = useState<Draft>(() => (port ? toDraft(port) : emptyDraft()));
  const [submitted, setSubmitted] = useState(false);
  const [createPort, { isLoading: creating }] = useCreatePortMutation();
  const [updatePort, { isLoading: updating }] = useUpdatePortMutation();
  const saving = creating || updating;
  const errors = draftErrors(draft);
  const invalid = hasErrors(errors);
  const show = <T,>(value: T) => (submitted ? value : undefined);
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const setCharge = (id: number, patch: Partial<ChargeRow>) =>
    set({ charges: draft.charges.map((row) => (row.id === id ? { ...row, ...patch } : row)) });

  const save = async () => {
    setSubmitted(true);
    if (invalid) return;
    try {
      if (port) await updatePort({ id: port._id, body: toInput(draft) }).unwrap();
      else await createPort(toInput(draft)).unwrap();
      toast.success(port ? `${draft.name.trim()} saved` : `${draft.name.trim()} added`);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the port'));
    }
  };

  return (
    <Modal
      open
      size="xl"
      title={port ? `Edit ${port.name}` : 'Add loading port'}
      description="Amounts are in the port's currency."
      onClose={onClose}
      closeOnBackdrop={false}
      footer={
        <>
          {submitted && invalid && <span className="mr-auto text-sm text-error" role="alert">Fix the highlighted fields</span>}
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={() => void save()} loading={saving} loadingText="Saving…">
            {port ? 'Save port' : 'Add port'}
          </Button>
        </>
      }
    >
      <form
        noValidate
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Port name" htmlFor="port-name" error={show(errors.name)}>
            <FormInput id="port-name" value={draft.name} maxLength={120} placeholder="Chattogram" onChange={(e) => set({ name: e.target.value })} />
          </FormField>
          <FormField label="UN/LOCODE" htmlFor="port-code" error={show(errors.code)} hint="Optional, e.g. BDCGP.">
            <FormInput
              id="port-code"
              value={draft.code}
              maxLength={5}
              className="font-mono uppercase"
              onChange={(e) => set({ code: e.target.value.toUpperCase() })}
            />
          </FormField>
          <FormField label="City" htmlFor="port-city">
            <FormInput id="port-city" value={draft.city} maxLength={120} onChange={(e) => set({ city: e.target.value })} />
          </FormField>
          <FormField label="Country" htmlFor="port-country" error={show(errors.country)}>
            <FormInput id="port-country" value={draft.country} maxLength={80} onChange={(e) => set({ country: e.target.value })} />
          </FormField>
          <FormField label="Currency" htmlFor="port-currency">
            <select
              id="port-currency"
              className="input-base"
              value={draft.currency}
              onChange={(e) => set({ currency: e.target.value as Draft['currency'] })}
            >
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
            </select>
          </FormField>
          <FormField label="Order in lists" htmlFor="port-order" error={show(errors.sortOrder)} hint="Lower numbers come first.">
            <FormInput id="port-order" type="number" min={0} step={1} value={draft.sortOrder} onChange={(e) => set({ sortOrder: e.target.value })} />
          </FormField>
          <div className="sm:col-span-2">
          <FormField label="Note for buyers" htmlFor="port-note" hint="Optional, shown under the port name.">
            <FormInput
              id="port-note"
              value={draft.note.en}
              maxLength={300}
              placeholder="e.g. Main port for full containers"
              onChange={(e) => set({ note: { ...draft.note, en: e.target.value } })}
            />
          </FormField>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex items-center gap-2 text-sm text-primaryText">
            <input type="checkbox" className="h-4 w-4" checked={draft.active} onChange={(e) => set({ active: e.target.checked })} />
            Offer to buyers
          </label>
          <label className={`flex items-center gap-2 text-sm ${draft.active ? 'text-primaryText' : 'text-muted-text'}`}>
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={draft.active && draft.isDefault}
              disabled={!draft.active}
              onChange={(e) => set({ isDefault: e.target.checked })}
            />
            Default port (used when the buyer does not choose)
          </label>
        </div>

        <fieldset className="space-y-3 border-t border-border-default pt-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <legend className="text-sm font-semibold text-heading">Charges</legend>
              <p className="mt-1 text-xs text-muted-text">Each charge is multiplied by its basis: shipments, m³, cartons or containers.</p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              icon="plus"
              disabled={draft.charges.length >= MAX_CHARGES}
              onClick={() => set({ charges: [...draft.charges, { id: nextId(), label: { en: '' }, basis: 'shipment', amount: '' }] })}
            >
              Add charge
            </Button>
          </div>

          {draft.charges.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-default px-4 py-6 text-center text-sm text-muted-text">
              No charges. Quotations from this port show FOB prices only.
            </p>
          ) : (
            <ul className="space-y-3">
              {draft.charges.map((row, index) => {
                const rowErrors = errors.charges[index];
                return (
                  <li key={row.id} className="grid items-start gap-3 rounded-lg border border-border-default p-3 sm:grid-cols-[minmax(0,1fr)_11rem_8rem_auto]">
                    <FormField label="Charge" htmlFor={`charge-label-${row.id}`} error={show(rowErrors?.label)}>
                      <FormInput
                        id={`charge-label-${row.id}`}
                        value={row.label.en}
                        maxLength={120}
                        placeholder="e.g. Terminal handling"
                        onChange={(e) => setCharge(row.id, { label: { ...row.label, en: e.target.value } })}
                      />
                    </FormField>
                    <FormField label="Basis" htmlFor={`charge-basis-${row.id}`}>
                      <select
                        id={`charge-basis-${row.id}`}
                        className="input-base"
                        value={row.basis}
                        onChange={(e) => setCharge(row.id, { basis: e.target.value as PortChargeBasis })}
                      >
                        {BASES.map((basis) => (
                          <option key={basis} value={basis}>{BASIS_LABEL[basis]}</option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label={`Amount (${draft.currency})`} htmlFor={`charge-amount-${row.id}`} error={show(rowErrors?.amount)}>
                      <FormInput
                        id={`charge-amount-${row.id}`}
                        type="number"
                        min={0}
                        step="0.01"
                        inputMode="decimal"
                        className="tabular-nums"
                        value={row.amount}
                        onChange={(e) => setCharge(row.id, { amount: e.target.value })}
                      />
                    </FormField>
                    <div className="sm:pt-[1.625rem]">
                      <IconButton
                        icon="trash"
                        variant="ghost"
                        size="sm"
                        label={`Remove ${row.label.en || 'charge'}`}
                        onClick={() => set({ charges: draft.charges.filter((item) => item.id !== row.id) })}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
