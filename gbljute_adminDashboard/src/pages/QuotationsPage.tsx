import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  useCreateQuotationMutation,
  useGetProductsQuery,
  useGetQuotationsQuery,
} from '@/services/api';
import { API_BASE_URL } from '@/utils/constants';
import { getAccessToken } from '@/utils/storage';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import type { Quotation } from '@/types';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  HeadlessSelect,
  Icon,
  IconButton,
  Modal,
  PageHeader,
  Pagination,
  StatusBadge,
  TableContainer,
  TableSkeleton,
} from '@/components/ui';
import { EditOnly } from '@/components/auth/ReadOnly';
import { QuotationDetail, type WorkspaceTab } from '@/components/quotations/QuotationDetail';
import { STAGE_FILTERS, STATUS_LABEL, latestVersion, linesAwaitingApproval, normalizeStatus } from '@/components/quotations/workflow';

const PAGE_SIZE = 20;
const TABS: WorkspaceTab[] = ['overview', 'quote', 'messages', 'proofs', 'samples', 'activity'];
const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Opens a PDF blob in a new tab and frees the memory a minute later. */
const openBlob = (blob: Blob) => {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export function QuotationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState<string>(() => normalizeStatus(searchParams.get('status')));
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') ?? '');
  const [search, setSearch] = useState(searchInput);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  // Team emails link to /quotations?open=<id>, optionally with &tab=messages.
  const [detailId, setDetailId] = useState<string | null>(() => searchParams.get('open'));
  const [detailTab, setDetailTab] = useState<WorkspaceTab>(() => {
    const tab = searchParams.get('tab') as WorkspaceTab | null;
    return tab && TABS.includes(tab) ? tab : 'overview';
  });
  const openDetail = (id: string, tab: WorkspaceTab = 'overview') => {
    setDetailTab(tab);
    setDetailId(id);
  };
  const closeDetail = () => {
    setDetailId(null);
    if (searchParams.has('open') || searchParams.has('tab')) {
      const next = new URLSearchParams(searchParams);
      next.delete('open');
      next.delete('tab');
      setSearchParams(next, { replace: true });
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, isError, refetch } = useGetQuotationsQuery({
    page,
    limit: PAGE_SIZE,
    status: status || undefined,
    search: search || undefined,
  });
  const { data: productsData } = useGetProductsQuery({ page: 1, limit: 100, includeInactive: false });
  const [createQuotation, { isLoading: creating }] = useCreateQuotationMutation();

  const [client, setClient] = useState({ name: '', email: '', phone: '', company: '' });
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(50);
  const [unitType, setUnitType] = useState<'piece' | 'set' | 'dozen'>('piece');
  const [unitPrice, setUnitPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<
    Array<{ product: string; name: string; itemCode?: string; quantity: number; unitType: string; unitPrice?: number }>
  >([]);

  const quotations = data?.data.data ?? [];
  const total = data?.data.total ?? 0;
  const products = useMemo(() => productsData?.data.data ?? [], [productsData]);
  const selected = products.find((item) => item._id === productId);

  const previewTotal = useMemo(
    () =>
      lines.reduce((sum, line) => {
        const product = products.find((item) => item._id === line.product);
        const price = line.unitPrice ?? product?.basePrice ?? 0;
        return sum + price * line.quantity;
      }, 0),
    [lines, products],
  );

  const addLine = () => {
    if (!productId || !selected) return;
    setLines((current) => [
      ...current,
      {
        product: productId,
        name: selected.name,
        itemCode: selected.itemCode || selected.sku,
        quantity,
        unitType,
        unitPrice: unitPrice ? Number(unitPrice) : undefined,
      },
    ]);
    setProductId('');
    setUnitPrice('');
  };

  const onCreate = async () => {
    if (!client.name || !client.email || lines.length === 0) {
      toast.error('Client and at least one product are required');
      return;
    }
    try {
      await createQuotation({
        client,
        items: lines.map((line) => ({
          product: line.product,
          quantity: line.quantity,
          unitType: line.unitType,
          unitPrice: line.unitPrice,
        })),
        notes,
        status: 'draft',
      }).unwrap();
      toast.success('Quotation saved as draft');
      setCreateOpen(false);
      setLines([]);
      setNotes('');
      setClient({ name: '', email: '', phone: '', company: '' });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not create quotation'));
    }
  };

  const downloadPdf = async (id: string, number: string, preview = false) => {
    const token = getAccessToken();
    const response = await fetch(`${API_BASE_URL}/quotations/${id}/pdf${preview ? '?inline=1' : ''}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!response.ok) {
      toast.error('Could not download PDF');
      return;
    }
    const blob = await response.blob();
    if (preview) {
      openBlob(blob);
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${number}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const previewDraft = async () => {
    if (!client.name || !client.email || lines.length === 0) {
      toast.error('Client and at least one product are required');
      return;
    }
    const token = getAccessToken();
    const response = await fetch(`${API_BASE_URL}/quotations/preview`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        client,
        items: lines.map((line) => ({
          product: line.product,
          quantity: line.quantity,
          unitType: line.unitType,
          unitPrice: line.unitPrice,
        })),
        notes,
      }),
    });
    if (!response.ok) {
      toast.error('Could not preview PDF');
      return;
    }
    openBlob(await response.blob());
  };

  const filtersActive = Boolean(search || status);
  const lineTotal = (line: (typeof lines)[number]) =>
    (line.unitPrice ?? products.find((item) => item._id === line.product)?.basePrice ?? 0) * line.quantity;

  const statusFilters: Array<{ value: string; label: string }> = [
    { value: '', label: 'All' },
    ...STAGE_FILTERS.map((item) => ({ value: item, label: STATUS_LABEL[item] })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quotations"
        description="Work through buyer requests: quote, negotiate, approve designs, handle samples and confirm orders."
        actions={
          <EditOnly>
          <Button icon="plus" onClick={() => setCreateOpen(true)}>
            New quotation
          </Button>
          </EditOnly>
        }
      />

      {isLoading ? (
        <TableSkeleton columns={6} label="Loading quotations…" />
      ) : isError ? (
        <Alert
          tone="danger"
          title="Quotations could not be loaded"
          action={
            <Button variant="secondary" size="sm" icon="refresh" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <TableContainer
          label="Quotations"
          className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}
          toolbar={
            <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center">
              <div role="radiogroup" aria-label="Status" className="flex gap-1 overflow-x-auto">
                {statusFilters.map((item) => {
                  const active = status === item.value;
                  return (
                    <button
                      key={item.value || 'all'}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setStatus(item.value);
                        setPage(1);
                      }}
                      className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                        active ? 'bg-forest text-white' : 'text-secondary-text hover:bg-surface-foreground hover:text-heading'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <div className="relative min-w-0 flex-1 lg:max-w-xs lg:ml-auto">
                <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-text" />
                <FormInput
                  type="search"
                  placeholder="Number, client or email"
                  aria-label="Search quotations"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          }
          footer={<Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} itemLabel="quotations" />}
        >
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col">Quotation</th>
                <th scope="col">Client</th>
                <th scope="col" className="text-right">Items</th>
                <th scope="col" className="text-right">Volume</th>
                <th scope="col" className="text-right">Total</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {quotations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="!p-0">
                    {filtersActive ? (
                      <EmptyState
                        compact
                        icon="search"
                        title="No quotations match"
                        description="Try another status or search."
                        action={
                          <Button variant="secondary" size="sm" onClick={() => { setStatus(''); setSearchInput(''); }}>
                            Clear filters
                          </Button>
                        }
                      />
                    ) : (
                      <EmptyState
                        compact
                        icon="clipboard"
                        title="No quotations yet"
                        description="RFQs from buyers appear here. You can also create one yourself."
                        action={<EditOnly><Button size="sm" icon="plus" onClick={() => setCreateOpen(true)}>New quotation</Button></EditOnly>}
                      />
                    )}
                  </td>
                </tr>
              ) : (
                quotations.map((quotation) => (
                  <tr key={quotation._id}>
                    <td className="whitespace-nowrap">
                      <button
                        type="button"
                        className="font-medium text-heading underline-offset-2 hover:text-accent hover:underline"
                        onClick={() => openDetail(quotation._id)}
                      >
                        {quotation.quotationNumber}
                        <span className="sr-only"> – open details</span>
                      </button>
                      <p className="text-xs text-muted-text">
                        <time dateTime={quotation.createdAt}>{dateFormat.format(new Date(quotation.createdAt))}</time>
                        {quotation.validUntil && <> · valid to {dateFormat.format(new Date(quotation.validUntil))}</>}
                      </p>
                    </td>
                    <td className="min-w-48">
                      <p className="font-medium text-heading">{quotation.client.company || quotation.client.name}</p>
                      <p className="text-xs text-muted-text">
                        {quotation.client.company ? `${quotation.client.name} · ` : ''}
                        {quotation.client.email}
                      </p>
                    </td>
                    <td className="text-right tabular-nums">
                      {quotation.items.length}
                      {quotation.items.some((item) => item.customizedModules?.some((key) => key !== 'proposal')) && (
                        <span className="mt-1 block"><Badge tone="jute">Customized</Badge></span>
                      )}
                      {quotation.items.some((item) => item.priceSource === 'on-request') && (
                        <span className="mt-1 block"><Badge tone="warning">Needs price</Badge></span>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-right tabular-nums">{quotation.totalCbm.toFixed(3)} m³</td>
                    <td className="whitespace-nowrap text-right font-medium tabular-nums text-heading">{euro.format(quotation.total)}</td>
                    <td>
                      <StatusBadge status={quotation.status} />
                      <RowSignals quotation={quotation} onOpen={(tab) => openDetail(quotation._id, tab)} />
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-0.5">
                        <IconButton
                          icon="eye"
                          size="sm"
                          label={`Preview PDF of ${quotation.quotationNumber}`}
                          onClick={() => void downloadPdf(quotation._id, quotation.quotationNumber, true)}
                        />
                        <IconButton
                          icon="download"
                          size="sm"
                          label={`Download PDF of ${quotation.quotationNumber}`}
                          onClick={() => void downloadPdf(quotation._id, quotation.quotationNumber)}
                        />
                        <Button variant="secondary" size="sm" className="ml-1" onClick={() => openDetail(quotation._id)}>
                          Open
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableContainer>
      )}

      <QuotationDetail
        quotationId={detailId}
        fallback={quotations.find((item) => item._id === detailId) ?? null}
        initialTab={detailTab}
        onClose={closeDetail}
        actions={(quotation) => (
          <>
            <IconButton icon="eye" label="Preview PDF" onClick={() => void downloadPdf(quotation._id, quotation.quotationNumber, true)} />
            <IconButton icon="download" label="Download PDF" onClick={() => void downloadPdf(quotation._id, quotation.quotationNumber)} />
          </>
        )}
      />

      {/* Create quotation */}
      <Modal
        open={createOpen}
        title="New quotation"
        description="Saved as a draft. You can preview the PDF before saving."
        onClose={() => setCreateOpen(false)}
        size="xl"
        closeOnBackdrop={false}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="secondary" icon="eye" disabled={creating} onClick={() => void previewDraft()}>
              Preview PDF
            </Button>
            <Button loading={creating} loadingText="Saving…" onClick={() => void onCreate()}>
              Save as draft
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          <fieldset className="space-y-3">
            <legend className="text-eyebrow mb-2">Client</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Contact name" htmlFor="q-name" required>
                <FormInput id="q-name" autoComplete="off" value={client.name} onChange={(event) => setClient({ ...client, name: event.target.value })} />
              </FormField>
              <FormField label="Email" htmlFor="q-email" required>
                <FormInput id="q-email" type="email" autoComplete="off" value={client.email} onChange={(event) => setClient({ ...client, email: event.target.value })} />
              </FormField>
              <FormField label="Company" htmlFor="q-company">
                <FormInput id="q-company" value={client.company} onChange={(event) => setClient({ ...client, company: event.target.value })} />
              </FormField>
              <FormField label="Phone" htmlFor="q-phone">
                <FormInput id="q-phone" type="tel" value={client.phone} onChange={(event) => setClient({ ...client, phone: event.target.value })} />
              </FormField>
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-eyebrow mb-2">Products</legend>
            <div className="grid items-end gap-3 rounded-lg bg-surface-foreground p-3 sm:grid-cols-[minmax(0,3fr)_6rem_7rem_7rem_auto]">
              <FormField label="Product" htmlFor="q-product">
                <HeadlessSelect
                  id="q-product"
                  value={productId}
                  onChange={setProductId}
                  placeholder="Choose a product…"
                  options={products.map((product) => ({
                    value: product._id,
                    label: `${product.itemCode ? `${product.itemCode} · ` : ''}${product.name}`,
                  }))}
                />
              </FormField>
              <FormField label="Quantity" htmlFor="q-qty">
                <FormInput id="q-qty" type="number" min={1} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
              </FormField>
              <FormField label="Unit" htmlFor="q-unit">
                <HeadlessSelect
                  id="q-unit"
                  value={unitType}
                  onChange={(value) => setUnitType(value as typeof unitType)}
                  options={[
                    { value: 'piece', label: 'Piece' },
                    { value: 'set', label: 'Set' },
                    { value: 'dozen', label: 'Dozen' },
                  ]}
                />
              </FormField>
              <FormField label="Unit price €" htmlFor="q-price">
                <FormInput
                  id="q-price"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  placeholder={selected ? selected.basePrice.toFixed(2) : 'List'}
                  value={unitPrice}
                  onChange={(event) => setUnitPrice(event.target.value)}
                />
              </FormField>
              <Button variant="secondary" icon="plus" disabled={!productId} onClick={addLine}>
                Add
              </Button>
            </div>

            {lines.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-muted-text">
                No products added yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border-default">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th scope="col">Product</th>
                      <th scope="col" className="text-right">Qty</th>
                      <th scope="col">Unit</th>
                      <th scope="col" className="text-right">Unit price</th>
                      <th scope="col" className="text-right">Line total</th>
                      <th scope="col"><span className="sr-only">Remove</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => {
                      const listPrice = products.find((item) => item._id === line.product)?.basePrice;
                      return (
                        <tr key={`${line.product}-${index}`}>
                          <td className="min-w-48">
                            <p className="font-medium text-heading">{line.name}</p>
                            {line.itemCode && <p className="text-xs text-muted-text">{line.itemCode}</p>}
                          </td>
                          <td className="text-right">
                            <FormInput
                              type="number"
                              min={1}
                              aria-label={`Quantity of ${line.name}`}
                              className="ml-auto w-20 text-right"
                              value={line.quantity}
                              onChange={(event) =>
                                setLines((current) =>
                                  current.map((item, i) => (i === index ? { ...item, quantity: Number(event.target.value) } : item)),
                                )
                              }
                            />
                          </td>
                          <td className="capitalize">{line.unitType}</td>
                          <td className="whitespace-nowrap text-right tabular-nums">
                            {euro.format(line.unitPrice ?? listPrice ?? 0)}
                            {line.unitPrice === undefined && <span className="block text-[11px] text-muted-text">list price</span>}
                          </td>
                          <td className="whitespace-nowrap text-right font-medium tabular-nums text-heading">{euro.format(lineTotal(line))}</td>
                          <td className="text-right">
                            <IconButton
                              icon="trash"
                              size="sm"
                              label={`Remove ${line.name}`}
                              className="hover:!text-error"
                              onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={4} className="border-t border-border-default px-4 py-3 text-right text-sm text-secondary-text">
                        Estimated total
                      </td>
                      <td className="border-t border-border-default px-4 py-3 text-right font-semibold tabular-nums text-heading">
                        {euro.format(previewTotal)}
                      </td>
                      <td className="border-t border-border-default" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </fieldset>

          <FormField label="Notes for the client" htmlFor="q-notes" hint="Printed on the quotation PDF.">
            <FormTextarea id="q-notes" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}

/** Small cues on a row: unread messages, a counter-offer to answer, designs waiting. */
function RowSignals({ quotation, onOpen }: { quotation: Quotation; onOpen: (tab: WorkspaceTab) => void }) {
  const unread = quotation.unreadForStaff ?? 0;
  const latest = latestVersion(quotation);
  const countered = latest?.by === 'buyer' && latest.status === 'open';
  const proofs = linesAwaitingApproval(quotation);
  const proofsChanges = (quotation.proofs ?? []).some((proof) => proof.status === 'changes-requested');
  const samples = (quotation.samples ?? []).some((sample) => sample.status === 'requested' || sample.status === 'confirmed');
  if (!unread && !countered && !samples && !(proofsChanges && proofs.length)) return null;
  const cue = 'mt-1 flex rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2';
  return (
    <div className="mt-0.5 space-y-0.5">
      {unread > 0 && (
        <button type="button" className={cue} onClick={() => onOpen('messages')}>
          <Badge tone="info">
            {unread} new {unread === 1 ? 'message' : 'messages'}
          </Badge>
        </button>
      )}
      {countered && (
        <button type="button" className={cue} onClick={() => onOpen('quote')}>
          <Badge tone="warning">Counter-offer</Badge>
        </button>
      )}
      {proofsChanges && proofs.length > 0 && (
        <button type="button" className={cue} onClick={() => onOpen('proofs')}>
          <Badge tone="danger">Design changes</Badge>
        </button>
      )}
      {samples && (
        <button type="button" className={cue} onClick={() => onOpen('samples')}>
          <Badge tone="jute">Sample to handle</Badge>
        </button>
      )}
    </div>
  );
}
