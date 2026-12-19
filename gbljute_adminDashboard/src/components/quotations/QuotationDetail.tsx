import { useEffect, useState, type ReactNode } from 'react';
import { useGetQuotationQuery } from '@/services/api';
import { EditOnly } from '@/components/auth/ReadOnly';
import { Alert, Badge, Button, Card, CardBody, CardHeader, SlideOver, Spinner, StatusBadge, TabPanel, Tabs, type BadgeTone } from '@/components/ui';
import type { Quotation, QuotationCustomSpec, QuotationItem, QuotationPriceSource, UploadedFile } from '@/types';
import { ActivityPanel } from './ActivityPanel';
import { MessagesPanel } from './MessagesPanel';
import { ProofsPanel } from './ProofsPanel';
import { QuotePanel } from './QuotePanel';
import { SamplesPanel } from './SamplesPanel';
import { StagePanel } from './StagePanel';
import { dateFormat, isHttps, linesAwaitingApproval } from './workflow';

const MODULE_LABEL: Record<string, string> = {
  size: 'Size',
  colour: 'Colour',
  material: 'Material',
  parts: 'Parts',
  print: 'Print / logo',
  template: 'Template',
  attachment: 'Attachment',
  requirement: 'Requirement',
  proposal: 'Target price',
};

const PRICE_SOURCE: Record<QuotationPriceSource, { label: string; tone: BadgeTone }> = {
  system: { label: 'List price', tone: 'neutral' },
  estimate: { label: 'System estimate', tone: 'info' },
  'on-request': { label: 'Price on request', tone: 'warning' },
  staff: { label: 'Your price', tone: 'brand' },
};

const CONTAINER_LABEL: Record<string, string> = {
  lcl: 'LCL (shared container)',
  twentyFoot: "20′ GP",
  fortyFoot: "40′ GP",
  fortyHighCube: "40′ HC",
};

const BASIS_UNIT: Record<string, string> = {
  shipment: 'shipment',
  cbm: 'm³',
  carton: 'cartons',
  twentyFoot: "× 20′",
  fortyFoot: "× 40′",
  fortyHighCube: "× 40′ HC",
};

const labelText = (label: unknown) =>
  typeof label === 'string' ? label : ((label as { en?: string } | undefined)?.en ?? '');

export type WorkspaceTab = 'overview' | 'quote' | 'messages' | 'proofs' | 'samples' | 'activity';

interface QuotationDetailProps {
  /** The quotation to open; null closes the panel. */
  quotationId: string | null;
  /** The copy from the list, shown while the fresh one loads. */
  fallback?: Quotation | null;
  initialTab?: WorkspaceTab;
  onClose: () => void;
  /** Header buttons, for example PDF preview. */
  actions?: (quotation: Quotation) => ReactNode;
}

/** Workspace for one quotation: stage, request details, quote versions, messages, proofs, samples and history. */
export function QuotationDetail({ quotationId, fallback, initialTab = 'overview', onClose, actions }: QuotationDetailProps) {
  const { data, isError, isFetching, refetch } = useGetQuotationQuery(quotationId ?? '', { skip: !quotationId, refetchOnMountOrArgChange: true });
  const fresh = data?.data && data.data._id === quotationId ? data.data : null;
  const quotation = quotationId ? (fresh ?? (fallback?._id === quotationId ? fallback : null)) : null;
  const [tab, setTab] = useState<WorkspaceTab>(initialTab);

  useEffect(() => {
    if (quotationId) setTab(initialTab);
  }, [quotationId, initialTab]);

  const unread = quotation?.unreadForStaff ?? 0;
  const awaiting = quotation ? linesAwaitingApproval(quotation).length : 0;
  const openSamples = (quotation?.samples ?? []).filter((sample) => ['requested', 'quoted', 'confirmed', 'sent'].includes(sample.status)).length;

  return (
    <SlideOver
      open={Boolean(quotationId)}
      onClose={onClose}
      title={quotation?.quotationNumber ?? 'Quotation'}
      description={quotation ? `${quotation.client.company || quotation.client.name} · ${quotation.client.email}` : undefined}
      actions={quotation && actions?.(quotation)}
      meta={quotation && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-secondary-text">
          <StatusBadge status={quotation.status} />
          <span>Received {dateFormat.format(new Date(quotation.createdAt))}</span>
          {quotation.validUntil && <span>· valid to {dateFormat.format(new Date(quotation.validUntil))}</span>}
          {quotation.language && quotation.language !== 'en' && <span>· emails in {LANGUAGE[quotation.language]}</span>}
        </div>
      )}
    >
      {!quotation ? (
        isError ? (
          <Alert
            tone="danger"
            title="This quotation could not be loaded"
            action={
              <Button size="sm" variant="secondary" icon="refresh" onClick={() => void refetch()}>
                Try again
              </Button>
            }
          />
        ) : (
          <div className="flex justify-center py-12">
            <Spinner label="Loading quotation…" />
          </div>
        )
      ) : (
        <div className={isFetching && !fresh ? 'opacity-70' : undefined}>
          <StagePanel quotation={quotation} />
          <div className="mt-5">
            <Tabs
              label="Quotation sections"
              sticky={false}
              value={tab}
              onChange={setTab}
              tabs={[
                { id: 'overview', label: 'Request' },
                { id: 'quote', label: 'Quote', count: quotation.versions?.length || undefined },
                { id: 'messages', label: 'Messages', count: unread || undefined },
                { id: 'proofs', label: 'Design approval', count: awaiting || undefined },
                { id: 'samples', label: 'Samples', count: openSamples || undefined },
                { id: 'activity', label: 'Activity' },
              ]}
            />
          </div>
          <TabPanel id="overview" active={tab === 'overview'}>
            <Overview quotation={quotation} onQuote={() => setTab('quote')} />
          </TabPanel>
          <TabPanel id="quote" active={tab === 'quote'}>
            <QuotePanel key={quotation._id} quotation={quotation} />
          </TabPanel>
          <TabPanel id="messages" active={tab === 'messages'}>
            <MessagesPanel quotation={quotation} active={tab === 'messages'} />
          </TabPanel>
          <TabPanel id="proofs" active={tab === 'proofs'}>
            <ProofsPanel quotation={quotation} />
          </TabPanel>
          <TabPanel id="samples" active={tab === 'samples'}>
            <SamplesPanel quotation={quotation} />
          </TabPanel>
          <TabPanel id="activity" active={tab === 'activity'}>
            <ActivityPanel quotation={quotation} />
          </TabPanel>
        </div>
      )}
    </SlideOver>
  );
}

const LANGUAGE: Record<NonNullable<Quotation['language']>, string> = {
  en: 'English',
  es: 'Spanish',
  nl: 'Dutch',
  de: 'German',
  ar: 'Arabic',
};

/** What the buyer asked for: totals, shipment and every line with its customization. */
function Overview({ quotation, onQuote }: { quotation: Quotation; onQuote: () => void }) {
  const money = new Intl.NumberFormat('en-IE', { style: 'currency', currency: quotation.currency ?? 'EUR' });
  const onRequest = quotation.items.filter((item) => item.priceSource === 'on-request').length;
  const designFiles = (quotation.designFiles ?? []).filter((file) => isHttps(file.url));
  const cartonCount = quotation.items.reduce((sum, item) => sum + (item.cartons ?? 0), 0);
  const totalLabel =
    quotation.importCostMode === 'buyer'
      ? (quotation.portChargesTotal ?? 0) > 0 ? 'Total (FOB + port)' : 'Total (FOB)'
      : quotation.importCostMode === 'admin-rates' ? 'Landed, excl. VAT' : 'Total';

  return (
    <div className="space-y-6">
          <Card>
            <CardBody>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat label="Lines" value={String(quotation.items.length)} />
                <Stat
                  label="Volume"
                  value={`${quotation.totalCbm.toFixed(3)} m³${cartonCount > 0 ? ` · ${cartonCount.toLocaleString('en-GB')} ctn` : ''}`}
                />
                <Stat label="FOB subtotal" value={money.format(quotation.subtotal)} />
                <Stat label={totalLabel} value={money.format(quotation.total)} />
              </div>
              {onRequest > 0 && (
                <p className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning-muted px-3 py-2 text-sm text-heading">
                  <span>{onRequest} {onRequest === 1 ? 'line needs' : 'lines need'} a price from you. They are not in the totals yet.</span>
                  <EditOnly><Button size="sm" variant="secondary" onClick={onQuote}>Set prices</Button></EditOnly>
                </p>
              )}
            </CardBody>
          </Card>

          <ShipmentCard quotation={quotation} money={money} />

          <section aria-labelledby="lines-heading" className="space-y-3">
            <h3 id="lines-heading" className="text-sm font-semibold text-heading">Lines</h3>
            {quotation.items.map((item, index) => (
              <LineCard key={item.lineId ?? index} item={item} money={money} />
            ))}
          </section>

          {(quotation.notes || designFiles.length > 0) && (
            <Card>
              <CardHeader title="From the buyer" headingLevel={3} />
              <CardBody className="space-y-4">
                {quotation.notes && <p className="whitespace-pre-line text-sm text-primaryText">{quotation.notes}</p>}
                {designFiles.length > 0 && <FileList files={designFiles} />}
              </CardBody>
            </Card>
          )}
    </div>
  );
}

function LineCard({ item, money }: { item: QuotationItem; money: Intl.NumberFormat }) {
  const source = item.priceSource ? PRICE_SOURCE[item.priceSource] : null;
  const modules = item.customizedModules ?? [];
  const spec = item.customSpec;
  const variant = [item.variant?.size && item.variant.size !== 'ONE' ? item.variant.size : '', item.variant?.color, item.variant?.weight ? `${item.variant.weight} gr` : '']
    .filter(Boolean)
    .join(' · ');
  return (
    <article className="surface-card space-y-4 p-4" aria-label={item.name}>
      <div className="flex gap-3">
        {isHttps(item.image) ? (
          <img src={item.image} alt="" className="h-16 w-14 shrink-0 rounded-md border border-border-default object-cover" />
        ) : (
          <div className="h-16 w-14 shrink-0 rounded-md bg-surface-foreground" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-medium text-heading">{item.name}</p>
          <p className="text-xs text-muted-text">{[item.itemCode, item.variant?.sku, variant].filter(Boolean).join(' · ')}</p>
          <p className="mt-1 text-sm text-secondary-text">
            {item.quantity.toLocaleString('en-GB')} {item.unitType}{item.quantity === 1 ? '' : 's'} · {item.lineCbm.toFixed(3)} m³
            {item.lineWeightKg != null && ` · ${item.lineWeightKg.toLocaleString('en-GB')} kg`}
          </p>
          {item.carton && (
            <p className="mt-0.5 text-xs text-muted-text">
              {item.cartons != null && `${item.cartons.toLocaleString('en-GB')} × `}
              {[labelText(item.carton.label), `${item.carton.lengthCm} × ${item.carton.widthCm} × ${item.carton.heightCm} cm`, `${item.carton.pcsPerCarton} per carton`]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="font-medium tabular-nums text-heading">
            {item.priceSource === 'on-request' ? 'On request' : money.format(item.lineTotal)}
          </p>
          {item.priceSource !== 'on-request' && (
            <p className="text-xs tabular-nums text-muted-text">{money.format(item.unitPrice)} / unit</p>
          )}
          {source && <Badge tone={source.tone} className="mt-1">{source.label}</Badge>}
        </div>
      </div>

      {modules.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Customized">
          {modules.map((key) => (
            <Badge key={key} tone="jute">{MODULE_LABEL[key] ?? key}</Badge>
          ))}
        </div>
      )}

      {spec && <SpecList spec={spec} />}

      {(modules.length > 0 || item.priceSource === 'on-request') && (
        <div className="grid gap-3 rounded-lg bg-surface-foreground p-3 sm:grid-cols-3">
          <Stat
            label="System estimate"
            value={item.systemEstimate != null ? `${money.format(item.systemEstimate)} / unit` : 'None, price on request'}
          />
          <Stat
            label="Buyer's target"
            value={spec?.proposalPrice != null ? `${money.format(spec.proposalPrice)} / unit` : 'Not given'}
          />
          <Stat label="Your price" value={item.priceSource === 'staff' ? `${money.format(item.unitPrice)} / unit` : 'Not set'} />
        </div>
      )}
    </article>
  );
}

/** Loading port, container plan and how freight and import costs were treated. */
function ShipmentCard({ quotation, money }: { quotation: Quotation; money: Intl.NumberFormat }) {
  const port = quotation.loadingPort;
  const plan = quotation.containerPlan;
  const charges = quotation.portCharges ?? [];
  const mode = quotation.importCostMode;
  const breakdown = quotation.costBreakdown;
  if (!port && !plan && !mode) return null;
  const planText = plan ? (plan.type === 'lcl' ? 'LCL (shared container)' : `${plan.count} × ${CONTAINER_LABEL[plan.type] ?? plan.type}`) : 'Not chosen';
  const costRows = mode === 'admin-rates' && breakdown
    ? ([
        ['Freight', breakdown.shippingCost],
        ['Insurance', breakdown.insuranceCost],
        ['Customs duty', breakdown.customsDuty],
        ['Handling and documents', breakdown.handlingFees],
        ['Agent', breakdown.agentCommission],
      ] as const).filter(([, amount]) => amount > 0)
    : [];

  return (
    <Card>
      <CardHeader title="Shipment" headingLevel={3} />
      <CardBody className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Loading port" value={port ? [port.name, port.code].filter(Boolean).join(' · ') : 'None'} />
          <Stat label="Container" value={planText} />
          <Stat
            label="Import costs"
            value={mode === 'buyer' ? 'Buyer adds their own' : mode === 'admin-rates' ? 'Your rates (estimate)' : 'Rates at the time'}
          />
        </div>

        {charges.length > 0 && (
          <div className="rounded-lg border border-border-default">
            <p className="border-b border-border-default px-3 py-2 text-xs font-medium text-muted-text">Port charges</p>
            <ul className="divide-y divide-border-default text-sm">
              {charges.map((charge, index) => (
                <li key={index} className="flex items-baseline justify-between gap-3 px-3 py-2">
                  <span className="min-w-0 text-primaryText">
                    {labelText(charge.label)}
                    <span className="ml-2 text-xs tabular-nums text-muted-text">
                      {charge.basis === 'shipment' ? 'per shipment' : `${charge.quantity.toLocaleString('en-GB')} ${BASIS_UNIT[charge.basis] ?? ''} × ${money.format(charge.rate)}`}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-heading">{money.format(charge.total)}</span>
                </li>
              ))}
              <li className="flex justify-between gap-3 px-3 py-2 font-medium text-heading">
                <span>Port charges total</span>
                <span className="tabular-nums">{money.format(quotation.portChargesTotal ?? 0)}</span>
              </li>
            </ul>
          </div>
        )}

        {costRows.length > 0 && (
          <div className="grid gap-3 rounded-lg bg-surface-foreground p-3 sm:grid-cols-3">
            {costRows.map(([label, amount]) => (
              <Stat key={label} label={label} value={money.format(amount)} />
            ))}
          </div>
        )}
        {mode === 'admin-rates' && breakdown && (
          <p className="text-xs text-muted-text">
            VAT {money.format(breakdown.vatAmount)} is shown to the buyer separately and is not in the total.
          </p>
        )}
        {mode === 'buyer' && (
          <p className="text-xs text-muted-text">
            The total stops at the loading port. Freight, insurance, duty, clearance and VAT are for the buyer to add.
          </p>
        )}
        {port?.fxUsdPerEur != null && (
          <p className="text-xs text-muted-text">
            Port charges converted from {port.currency} at 1 EUR = {port.fxUsdPerEur} USD (your rate in settings).
          </p>
        )}
      </CardBody>
    </Card>
  );
}

function SpecList({ spec }: { spec: QuotationCustomSpec }) {
  const rows: Array<{ label: string; value: React.ReactNode }> = [];
  if (spec.size) {
    const dims = [spec.size.length, spec.size.width, spec.size.height].filter((value) => value != null);
    rows.push({ label: 'Size', value: [dims.length ? `${dims.join(' × ')} cm` : '', spec.size.note].filter(Boolean).join(' · ') });
  }
  if (spec.colour) {
    rows.push({
      label: 'Colour',
      value: spec.colour.other ? `Own colour: ${spec.colour.other}` : (
        <span className="inline-flex items-center gap-2">
          {spec.colour.hex && <span className="h-3.5 w-3.5 rounded-full border border-border-default" style={{ backgroundColor: spec.colour.hex }} aria-hidden="true" />}
          {spec.colour.label?.en ?? spec.colour.key}
        </span>
      ),
    });
  }
  if (spec.material) {
    rows.push({ label: 'Material', value: spec.material.other ? `Own material: ${spec.material.other}` : spec.material.label?.en ?? spec.material.key });
  }
  for (const part of spec.parts ?? []) {
    rows.push({ label: part.partLabel?.en ?? part.part, value: part.other ? `Own choice: ${part.other}` : part.label?.en ?? part.choice });
  }
  if (spec.print) {
    const method = spec.print.method === 'other' ? `Other: ${spec.print.other ?? ''}` : spec.print.label?.en ?? spec.print.method;
    rows.push({
      label: 'Print',
      value: (
        <div className="space-y-2">
          <p>{[method, spec.print.sides.length ? `sides: ${spec.print.sides.join(', ')}` : ''].filter(Boolean).join(' · ')}</p>
          {spec.print.logo && <FileList files={[{ ...spec.print.logo, name: spec.print.logo.name || 'Logo file' }]} />}
          {isHttps(spec.print.mockupUrl) && <Preview url={spec.print.mockupUrl!} label="2D mockup" />}
        </div>
      ),
    });
  }
  if (spec.template) {
    rows.push({
      label: 'Template',
      value: isHttps(spec.template.previewUrl) ? <Preview url={spec.template.previewUrl!} label="Template preview" /> : 'Chosen template',
    });
  }
  if (spec.attachments?.length) rows.push({ label: 'Attachments', value: <FileList files={spec.attachments} /> });
  if (spec.requirement) rows.push({ label: 'Requirement', value: <span className="whitespace-pre-line">{spec.requirement}</span> });
  if (!rows.length) return null;

  return (
    <dl className="divide-y divide-border-default rounded-lg border border-border-default text-sm">
      {rows.map((row, index) => (
        <div key={`${row.label}-${index}`} className="grid gap-1 px-3 py-2 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt className="text-muted-text">{row.label}</dt>
          <dd className="min-w-0 break-words text-primaryText">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function FileList({ files }: { files: UploadedFile[] }) {
  return (
    <ul className="space-y-1">
      {files.filter((file) => isHttps(file.url)).map((file, index) => (
        <li key={`${file.url}-${index}`}>
          <a href={file.url} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline-offset-2 hover:underline">
            {file.name || `File ${index + 1}`}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Preview({ url, label }: { url: string; label: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-block">
      <img src={url} alt={label} loading="lazy" className="h-28 rounded-md border border-border-default bg-surface-card object-contain" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-text">{label}</p>
      <p className="mt-0.5 break-words text-sm font-medium text-heading">{value}</p>
    </div>
  );
}
