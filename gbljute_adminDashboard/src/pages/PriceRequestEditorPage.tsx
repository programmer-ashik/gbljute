import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  useCreatePriceRequestMutation,
  useGetPortsQuery,
  useGetPriceRequestProductOptionsQuery,
  useGetPriceRequestQuery,
  useGetSuppliersQuery,
  useSetPriceRequestStatusMutation,
  useUpdatePriceRequestMutation,
} from '@/services/api';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  IconButton,
  PageHeader,
  SkeletonText,
  TabPanel,
  Tabs,
  buttonClass,
} from '@/components/ui';
import { EditOnly, useReadOnly } from '@/components/auth/ReadOnly';
import { useCategoryTree } from '@/components/sourcing/useCategoryOptions';
import { CategoryCascadeSelect } from '@/components/categories/CategoryCascadeSelect';
import { downloadPriceRequestExcel, excelFileName } from '@/components/sourcing/downloadPriceRequestExcel';
import { PRICE_REQUEST_STATUS } from '@/components/sourcing/status';
import { RepliesPanel } from '@/components/sourcing/RepliesPanel';
import { ComparePanel } from '@/components/sourcing/ComparePanel';
import { getErrorMessage } from '@/utils';
import type { PriceRequest, PriceRequestInput, PriceRequestProductOption, PriceRequestStatus } from '@/types';

const MAX_LINES = 300;
const dateTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

interface LineDraft {
  key: string;
  productId: string;
  sku?: string;
  refCode: string;
  name: string;
  photo?: string;
  sizeText?: string;
  colour?: string;
  setText?: string;
  material?: string;
  printFinish: string;
  packing: string;
  note: string;
}

interface Draft {
  title: string;
  portName: string;
  tiers: string;
  deadline: string;
  replyTo: string;
  packing: string;
  notes: string;
  lines: LineDraft[];
  supplierIds: string[];
}

const lineKey = (productId: string, sku?: string) => `${productId}::${sku ?? ''}`;

const emptyDraft = (): Draft => ({
  title: '',
  portName: '',
  tiers: '500, 1000, 5000',
  deadline: '',
  replyTo: '',
  packing: '',
  notes: '',
  lines: [],
  supplierIds: [],
});

const toDraft = (request: PriceRequest): Draft => ({
  title: request.title,
  portName: request.portName ?? '',
  tiers: request.tiers.join(', '),
  deadline: request.deadline ? request.deadline.slice(0, 10) : '',
  replyTo: request.replyTo ?? '',
  packing: request.packing ?? '',
  notes: request.notes ?? '',
  lines: request.lines.map((line) => ({
    key: lineKey(line.product, line.sku),
    productId: line.product,
    sku: line.sku,
    refCode: line.refCode,
    name: line.name,
    photo: line.photo,
    sizeText: line.sizeText,
    colour: line.colour,
    setText: line.setText,
    material: line.material,
    printFinish: line.printFinish ?? '',
    packing: line.packing ?? '',
    note: line.note ?? '',
  })),
  supplierIds: request.suppliers.map((s) => s.supplier),
});

/** "500, 1000, 5000" → [500, 1000, 5000]; null when not 1–5 different whole numbers. */
const parseTiers = (text: string): number[] | null => {
  const parts = text.split(/[,;/\s]+/).map((part) => part.replace(/[.']/g, '')).filter(Boolean);
  const tiers = parts.map(Number);
  if (!tiers.length || tiers.length > 5 || tiers.some((n) => !Number.isInteger(n) || n < 1 || n > 10_000_000)) return null;
  if (new Set(tiers).size !== tiers.length) return null;
  return [...tiers].sort((a, b) => a - b);
};

const toInput = (draft: Draft): PriceRequestInput => ({
  title: draft.title.trim(),
  portName: draft.portName.trim(),
  tiers: parseTiers(draft.tiers) ?? undefined,
  deadline: draft.deadline || null,
  replyTo: draft.replyTo.trim(),
  packing: draft.packing.trim(),
  notes: draft.notes.trim(),
  lines: draft.lines.map((line) => ({
    productId: line.productId,
    ...(line.sku ? { sku: line.sku } : {}),
    printFinish: line.printFinish.trim(),
    packing: line.packing.trim(),
    note: line.note.trim(),
  })),
  supplierIds: draft.supplierIds,
});

/** Create or edit a price request: header, products, factories, Excel downloads. */
export function PriceRequestEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id || id === 'new';
  const { data, isLoading, isError, refetch } = useGetPriceRequestQuery(id ?? '', { skip: isNew });
  const request = isNew ? undefined : data?.data;

  if (!isNew && isLoading) return <div className="p-6"><SkeletonText lines={8} /></div>;
  if (!isNew && (isError || !request)) {
    return (
      <EmptyState
        icon="alertCircle"
        title="Could not load this price request"
        description="It may have been deleted, or the connection dropped."
        action={<div className="flex gap-2"><Button variant="secondary" onClick={() => refetch()}>Try again</Button><Link to="/price-requests" className={buttonClass('ghost')}>Back to the list</Link></div>}
      />
    );
  }
  return <Editor key={request?._id ?? 'new'} request={request} />;
}

function Editor({ request }: { request?: PriceRequest }) {
  const navigate = useNavigate();
  const readOnly = useReadOnly();
  const [draft, setDraft] = useState<Draft>(() => (request ? toDraft(request) : emptyDraft()));
  const [saved, setSaved] = useState<string>(() => JSON.stringify(request ? toInput(toDraft(request)) : null));
  const [submitted, setSubmitted] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [tab, setTab] = useState<'details' | 'replies' | 'compare'>('details');
  const [createRequest, { isLoading: creating }] = useCreatePriceRequestMutation();
  const [updateRequest, { isLoading: updating }] = useUpdatePriceRequestMutation();
  const [setStatus, { isLoading: changingStatus }] = useSetPriceRequestStatusMutation();
  const { data: portsData } = useGetPortsQuery();
  const { data: suppliersData } = useGetSuppliersQuery();
  const saving = creating || updating;

  useEffect(() => {
    if (request) setSaved(JSON.stringify(toInput(toDraft(request))));
  }, [request]);

  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const setLine = (key: string, patch: Partial<LineDraft>) =>
    set({ lines: draft.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) });

  const tiers = parseTiers(draft.tiers);
  const errors = {
    title: draft.title.trim().length >= 2 ? undefined : 'Give the request a short title',
    tiers: tiers ? undefined : 'Enter 1 to 5 different quantities, e.g. 500, 1000, 5000',
  };
  const invalid = Boolean(errors.title || errors.tiers);
  const show = (value?: string) => (submitted ? value : undefined);
  const dirty = JSON.stringify(toInput(draft)) !== saved;

  const ports = (portsData?.data ?? []).filter((port) => port.active);
  const suppliers = useMemo(() => {
    const all = suppliersData?.data ?? [];
    return all.filter((s) => s.active || draft.supplierIds.includes(s._id));
  }, [suppliersData, draft.supplierIds]);

  const save = async () => {
    setSubmitted(true);
    if (invalid) {
      toast.error('Fix the highlighted fields');
      return;
    }
    try {
      if (request) {
        const result = await updateRequest({ id: request._id, body: toInput(draft) }).unwrap();
        setDraft(toDraft(result.data));
        setSaved(JSON.stringify(toInput(toDraft(result.data))));
        toast.success(`${result.data.number} saved`);
      } else {
        const result = await createRequest(toInput(draft)).unwrap();
        toast.success(`${result.data.number} created`);
        navigate(`/price-requests/${result.data._id}`, { replace: true });
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the price request'));
    }
  };

  const changeStatus = async (status: PriceRequestStatus) => {
    if (!request) return;
    try {
      await setStatus({ id: request._id, status }).unwrap();
      toast.success(`Marked as ${PRICE_REQUEST_STATUS[status].label.toLowerCase()}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not change the status'));
    }
  };

  const download = async (supplierId: string, name: string) => {
    if (!request) return;
    setDownloading(supplierId);
    try {
      await downloadPriceRequestExcel(request._id, supplierId, excelFileName(request.number, name));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not create the Excel file');
    } finally {
      setDownloading(null);
    }
  };

  const addLines = (product: PriceRequestProductOption, skus: Array<string | undefined>) => {
    const existing = new Set(draft.lines.map((line) => line.key));
    const added: LineDraft[] = [];
    for (const sku of skus) {
      const key = lineKey(product.productId, sku);
      if (existing.has(key)) continue;
      const variant = sku ? product.variants.find((v) => v.sku === sku) : undefined;
      added.push({
        key,
        productId: product.productId,
        sku,
        refCode: sku || product.itemCode || '',
        name: variant?.label || product.name,
        photo: product.photo,
        sizeText: variant?.sizeText || product.sizeText,
        colour: variant?.colour,
        printFinish: '',
        packing: '',
        note: '',
      });
    }
    if (!added.length) {
      toast.info('Already on the request');
      return;
    }
    if (draft.lines.length + added.length > MAX_LINES) {
      toast.error(`A request can have up to ${MAX_LINES} lines`);
      return;
    }
    set({ lines: [...draft.lines, ...added] });
  };

  const status = request?.status ?? 'draft';
  const downloadedAt = (supplierId: string) => request?.suppliers.find((s) => s.supplier === supplierId)?.downloadedAt;

  return (
    <div className="space-y-6">
      <PageHeader
        title={request ? `${request.number} · ${request.title}` : 'New price request'}
        description="Factories see the product, size and specification only: no brand, website or selling prices."
        breadcrumbs={[{ label: 'Sourcing' }, { label: 'Price requests', to: '/price-requests' }, { label: request?.number ?? 'New' }]}
        actions={
          request && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={PRICE_REQUEST_STATUS[status].tone}>{PRICE_REQUEST_STATUS[status].label}</Badge>
              <EditOnly>
                {status === 'draft' && (
                  <Button size="sm" variant="secondary" loading={changingStatus} onClick={() => void changeStatus('sent')}>Mark as sent</Button>
                )}
                {status === 'sent' && (
                  <Button size="sm" variant="secondary" loading={changingStatus} onClick={() => void changeStatus('closed')}>Close request</Button>
                )}
                {status !== 'draft' && (
                  <Button size="sm" variant="ghost" loading={changingStatus} onClick={() => void changeStatus('draft')}>Back to draft</Button>
                )}
              </EditOnly>
            </div>
          )
        }
      />

      {request && (
        <Tabs
          label="Price request sections"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'details', label: 'Details' },
            { id: 'replies', label: 'Replies' },
            { id: 'compare', label: 'Compare' },
          ]}
        />
      )}

      <TabPanel id="details" active={tab === 'details'} className="space-y-6">
      <Card>
        <CardHeader title="Request" description="Printed on the factory's Excel file." />
        <CardBody>
          <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2">
            <FormField label="Title" htmlFor="pr-title" error={show(errors.title)} required hint="e.g. Seagrass baskets – January">
              <FormInput id="pr-title" value={draft.title} maxLength={160} onChange={(e) => set({ title: e.target.value })} />
            </FormField>
            <FormField label="Loading port (FOB)" htmlFor="pr-port" hint="Prices are asked in USD, FOB this port.">
              <FormInput id="pr-port" list="pr-ports" value={draft.portName} maxLength={120} placeholder="e.g. Chattogram" onChange={(e) => set({ portName: e.target.value })} />
              <datalist id="pr-ports">
                {ports.map((port) => <option key={port._id} value={port.name} />)}
              </datalist>
            </FormField>
            <FormField label="Quantity tiers (pcs)" htmlFor="pr-tiers" error={show(errors.tiers)} hint="Up to 5 quantities, separated by commas.">
              <FormInput id="pr-tiers" value={draft.tiers} inputMode="numeric" onChange={(e) => set({ tiers: e.target.value })} />
            </FormField>
            <FormField label="Reply by" htmlFor="pr-deadline">
              <FormInput id="pr-deadline" type="date" value={draft.deadline} onChange={(e) => set({ deadline: e.target.value })} />
            </FormField>
            <FormField label="Reply to" htmlFor="pr-reply" hint="Name and WhatsApp or email the factory should reply to. Avoid your brand.">
              <FormInput id="pr-reply" value={draft.replyTo} maxLength={300} onChange={(e) => set({ replyTo: e.target.value })} />
            </FormField>
            <FormField label="Default packing" htmlFor="pr-packing" hint="Used for lines without their own packing.">
              <FormInput id="pr-packing" value={draft.packing} maxLength={300} placeholder="e.g. Each piece in a polybag, 5-ply export carton" onChange={(e) => set({ packing: e.target.value })} />
            </FormField>
            <div className="sm:col-span-2">
              <FormField label="Notes for the factory" htmlFor="pr-notes">
                <FormTextarea id="pr-notes" rows={2} value={draft.notes} maxLength={2000} onChange={(e) => set({ notes: e.target.value })} />
              </FormField>
            </div>
          </fieldset>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title={`Products (${draft.lines.length})`}
          description="Each line is one product, or one size/colour of a product. Size, colour, material and set contents come from the product."
        />
        <CardBody className="space-y-5">
          <EditOnly>
            <ProductPicker onAdd={addLines} chosen={new Set(draft.lines.map((line) => line.key))} />
          </EditOnly>
          {draft.lines.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-default px-4 py-8 text-center text-sm text-muted-text">
              No products yet. Search above and add the products or sizes you need prices for.
            </p>
          ) : (
            <ol className="space-y-3">
              {draft.lines.map((line, index) => (
                <li key={line.key} className="rounded-lg border border-border-default p-3">
                  <div className="flex gap-3">
                    <span className="w-6 shrink-0 pt-1 text-right text-sm tabular-nums text-muted-text">{index + 1}</span>
                    {line.photo ? (
                      <img src={line.photo} alt="" className="h-16 w-16 shrink-0 rounded border border-border-default bg-white object-contain" loading="lazy" />
                    ) : (
                      <div className="h-16 w-16 shrink-0 rounded border border-dashed border-border-default" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-heading">{line.name}</p>
                      <p className="font-mono text-xs text-muted-text">{line.refCode}</p>
                      <p className="mt-1 text-sm text-secondary-text">
                        {[line.sizeText, line.colour, line.material].filter(Boolean).join(' · ') || 'No size or colour on the product'}
                      </p>
                      {line.setText && <p className="text-sm text-secondary-text">{line.setText}</p>}
                    </div>
                    <EditOnly>
                      <IconButton icon="trash" variant="ghost" size="sm" label={`Remove ${line.name}`} onClick={() => set({ lines: draft.lines.filter((l) => l.key !== line.key) })} />
                    </EditOnly>
                  </div>
                  <fieldset disabled={readOnly} className="mt-3 grid gap-3 sm:ml-[6.5rem] sm:grid-cols-3">
                    <FormInput aria-label={`Print or finish for line ${index + 1}`} placeholder="Print / finish (e.g. laminated, 1-colour logo)" value={line.printFinish} maxLength={300} onChange={(e) => setLine(line.key, { printFinish: e.target.value })} />
                    <FormInput aria-label={`Packing for line ${index + 1}`} placeholder={draft.packing ? `Packing (default: ${draft.packing})` : 'Packing'} value={line.packing} maxLength={300} onChange={(e) => setLine(line.key, { packing: e.target.value })} />
                    <FormInput aria-label={`Note for line ${index + 1}`} placeholder="Note for the factory" value={line.note} maxLength={1000} onChange={(e) => setLine(line.key, { note: e.target.value })} />
                  </fieldset>
                </li>
              ))}
            </ol>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Factories" description="Each factory gets its own Excel file with its name on it." />
        <CardBody className="space-y-4">
          {suppliers.length === 0 ? (
            <Alert tone="info" title="No factories yet" action={<Link to="/factories" className="text-sm font-medium text-accent">Add factories</Link>}>
              Add the factories you buy from first.
            </Alert>
          ) : (
            <ul className="divide-y divide-border-default">
              {suppliers.map((supplier) => {
                const chosen = draft.supplierIds.includes(supplier._id);
                const onRequest = request?.suppliers.some((s) => s.supplier === supplier._id);
                const last = downloadedAt(supplier._id);
                return (
                  <li key={supplier._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <label className="flex items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        disabled={readOnly}
                        checked={chosen}
                        onChange={(e) =>
                          set({ supplierIds: e.target.checked ? [...draft.supplierIds, supplier._id] : draft.supplierIds.filter((sid) => sid !== supplier._id) })
                        }
                      />
                      <span>
                        <span className="font-medium text-heading">{supplier.name}</span>
                        {!supplier.active && <span className="ml-2 text-xs text-muted-text">(inactive)</span>}
                        {supplier.whatsapp && <span className="block text-xs text-muted-text">WhatsApp {supplier.whatsapp}</span>}
                      </span>
                    </label>
                    {request && chosen && onRequest && (
                      <div className="flex items-center gap-3">
                        {last && <span className="text-xs text-muted-text">Downloaded {dateTime.format(new Date(last))}</span>}
                        <Button
                          size="sm"
                          variant="secondary"
                          icon="download"
                          disabled={dirty || draft.lines.length === 0}
                          loading={downloading === supplier._id}
                          loadingText="Preparing…"
                          onClick={() => void download(supplier._id, supplier.name)}
                        >
                          Download Excel
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {request && dirty && <p className="text-sm text-warning">Save your changes before downloading, so the file matches what you see.</p>}
          {!request && <p className="text-sm text-muted-text">Save the request first; then a download button appears for each factory.</p>}
          <p className="text-xs text-muted-text">
            Product photos go into the file as they are. If a photo shows your logo or a watermark, the factory will see it.
          </p>
        </CardBody>
      </Card>

      <EditOnly>
        <div className="sticky bottom-0 z-20 -mx-1 rounded-t-xl border border-b-0 border-border-default bg-surface-card px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-end gap-3">
            {dirty && <span className="mr-auto text-sm text-secondary-text">Unsaved changes</span>}
            <Button variant="ghost" onClick={() => navigate('/price-requests')}>Back to list</Button>
            <Button onClick={() => void save()} loading={saving} loadingText="Saving…" disabled={!dirty && Boolean(request)}>
              {request ? 'Save changes' : 'Create request'}
            </Button>
          </div>
        </div>
      </EditOnly>
      </TabPanel>

      {request && tab === 'replies' && <RepliesPanel request={request} />}
      {request && tab === 'compare' && <ComparePanel request={request} />}
    </div>
  );
}

/** Search products (and filter by category); add a whole product or single variants. */
function ProductPicker({ onAdd, chosen }: { onAdd: (product: PriceRequestProductOption, skus: Array<string | undefined>) => void; chosen: Set<string> }) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const { tree: categoryTree } = useCategoryTree();
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);
  const active = Boolean(search || category);
  const { data, isFetching, isError } = useGetPriceRequestProductOptionsQuery(
    { search: search || undefined, category: category || undefined },
    { skip: !active },
  );
  const products = data?.data ?? [];

  return (
    <div className="rounded-lg bg-surface-foreground p-4">
      <div className="space-y-3">
        <FormField label="Find products" htmlFor="pr-search">
          <FormInput id="pr-search" type="search" placeholder="Name, item code or SKU" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        </FormField>
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-heading">Category</legend>
          <CategoryCascadeSelect nodes={categoryTree} value={category} onChange={setCategory} noneLabel="All categories" />
        </fieldset>
      </div>
      {active && (
        <div className="mt-3 max-h-[28rem] overflow-y-auto rounded-lg border border-border-default bg-surface-card">
          {isError ? (
            <p className="p-4 text-sm text-error">Could not search products. Try again.</p>
          ) : isFetching && !products.length ? (
            <p className="p-4 text-sm text-muted-text">Searching…</p>
          ) : products.length === 0 ? (
            <p className="p-4 text-sm text-muted-text">No products found.</p>
          ) : (
            <>
              {category && products.length > 1 && (
                <div className="flex justify-end border-b border-border-default p-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="plus"
                    onClick={() => products.forEach((product) => onAdd(product, product.variants.length ? product.variants.map((v) => v.sku) : [undefined]))}
                  >
                    Add all {products.length} products
                  </Button>
                </div>
              )}
              <ul className="divide-y divide-border-default">
                {products.map((product) => {
                  const skus = product.variants.length ? product.variants.map((v) => v.sku) : [undefined];
                  const remaining = skus.filter((sku) => !chosen.has(lineKey(product.productId, sku))).length;
                  const allChosen = remaining === 0;
                  return (
                    <li key={product.productId} className="p-3">
                      <div className="flex items-center gap-3">
                        {product.photo ? (
                          <img src={product.photo} alt="" className="h-12 w-12 shrink-0 rounded border border-border-default bg-white object-contain" loading="lazy" />
                        ) : (
                          <div className="h-12 w-12 shrink-0 rounded border border-dashed border-border-default" aria-hidden="true" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-heading">{product.name}</p>
                          <p className="font-mono text-xs text-muted-text">{product.itemCode}</p>
                        </div>
                        <Button size="sm" variant={allChosen ? 'ghost' : 'secondary'} icon={allChosen ? 'check' : 'plus'} disabled={allChosen} onClick={() => onAdd(product, skus)}>
                          {allChosen ? 'Added' : remaining < skus.length ? `Add ${remaining} more` : skus.length > 1 ? `Add all ${skus.length}` : 'Add'}
                        </Button>
                      </div>
                      {product.variants.length > 1 && (
                        <ul className="mt-2 flex flex-wrap gap-2 pl-[3.75rem]">
                          {product.variants.map((variant) => {
                            const added = chosen.has(lineKey(product.productId, variant.sku));
                            return (
                              <li key={variant.sku}>
                                <button
                                  type="button"
                                  disabled={added}
                                  onClick={() => onAdd(product, [variant.sku])}
                                  className={`rounded-full border px-3 py-1 text-xs ${added ? 'border-transparent bg-accent-muted text-accent' : 'border-border-default text-secondary-text hover:border-accent hover:text-accent'}`}
                                >
                                  {added ? '✓ ' : '+ '}
                                  {[variant.sizeText, variant.colour].filter(Boolean).join(' · ') || variant.sku}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
