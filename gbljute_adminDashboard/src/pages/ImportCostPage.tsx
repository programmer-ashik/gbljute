import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import {
  useGetAppSettingsQuery,
  useGetImportConfigQuery,
  useUpdateImportCostModeMutation,
  useUpdateImportConfigMutation,
  useUpsertDutyRateMutation,
  useDeleteDutyRateMutation,
} from '@/services/api';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  HeadlessSelect,
  IconButton,
  PageHeader,
  SkeletonText,
  Table,
  TableContainer,
  TableEmpty,
  Td,
  Th,
  useConfirm,
} from '@/components/ui';
import { publicSiteUrl } from '@/config/navigation';
import { getErrorMessage } from '@/utils';
import type { DutyRate, ImportCostConfig, ImportCostMode } from '@/types';
import { EditOnly, useReadOnly } from '@/components/auth/ReadOnly';

const reviewedFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

type Rates = Pick<
  ImportCostConfig,
  | 'vatRate'
  | 'insurancePercentage'
  | 'handlingFee'
  | 'documentationFee'
  | 'agentCommission'
  | 'seaFreightTwenty'
  | 'seaFreightForty'
  | 'airFreightPerCbm'
  | 'railFreightPerCbm'
  | 'freeSpacePercentage'
  | 'defaultCurrency'
>;
type NumberKey = Exclude<keyof Rates, 'defaultCurrency'>;

const pick = (config: ImportCostConfig): Rates => ({
  vatRate: config.vatRate,
  insurancePercentage: config.insurancePercentage,
  handlingFee: config.handlingFee,
  documentationFee: config.documentationFee,
  agentCommission: config.agentCommission,
  seaFreightTwenty: config.seaFreightTwenty,
  seaFreightForty: config.seaFreightForty,
  airFreightPerCbm: config.airFreightPerCbm,
  railFreightPerCbm: config.railFreightPerCbm ?? 0,
  freeSpacePercentage: config.freeSpacePercentage,
  defaultCurrency: config.defaultCurrency,
});

const limits: Partial<Record<NumberKey, number>> = { vatRate: 100, freeSpacePercentage: 90 };
const HS_CODE = /^[0-9][0-9.]{3,11}$/;
const emptyDuty: DutyRate = { hsCode: '', dutyPercentage: 0, description: '' };

export function ImportCostPage() {
  const { data, isLoading, isError, refetch } = useGetImportConfigQuery();
  const config = data?.data;
  const [updateConfig, { isLoading: saving }] = useUpdateImportConfigMutation();
  const [upsertDuty, { isLoading: savingDuty }] = useUpsertDutyRateMutation();
  const [deleteDuty] = useDeleteDutyRateMutation();
  const confirm = useConfirm();

  const [rates, setRates] = useState<Rates | null>(null);
  const [saved, setSaved] = useState<Rates | null>(null);
  const [duty, setDuty] = useState<DutyRate>(emptyDuty);
  const [dutySubmitted, setDutySubmitted] = useState(false);

  const configKey = config ? JSON.stringify(pick(config)) : '';
  useEffect(() => {
    if (!configKey) return;
    const next = JSON.parse(configKey) as Rates;
    setRates(next);
    setSaved(next);
  }, [configKey]);

  const dirty = Boolean(rates && saved) && JSON.stringify(rates) !== JSON.stringify(saved);
  const reviewedAt = config?.ratesReviewedAt ? new Date(config.ratesReviewedAt) : null;
  // Unreviewed rates can be confirmed as they are, without changing a figure.
  const canSave = dirty || (Boolean(config) && !reviewedAt);
  const errorFor = (key: NumberKey) => {
    const value = rates?.[key];
    if (value === undefined || !Number.isFinite(value) || value < 0) return 'Enter 0 or more';
    const max = limits[key];
    if (max !== undefined && value > max) return `Must be ${max} or less`;
    return undefined;
  };
  const numberKeys: NumberKey[] = [
    'vatRate', 'insurancePercentage', 'handlingFee', 'documentationFee', 'agentCommission',
    'seaFreightTwenty', 'seaFreightForty', 'airFreightPerCbm', 'railFreightPerCbm', 'freeSpacePercentage',
  ];
  const invalid = rates ? numberKeys.some((key) => errorFor(key)) : false;
  const currency = rates?.defaultCurrency ?? 'EUR';

  const dutyRates = useMemo(
    () => [...(config?.customsDutyRates ?? [])].sort((a, b) => a.hsCode.localeCompare(b.hsCode)),
    [config],
  );
  const dutyCode = duty.hsCode.replace(/\s+/g, '');
  const dutyErrors = {
    hsCode: HS_CODE.test(dutyCode) ? undefined : 'Use 4 to 12 digits (dots allowed), e.g. 6305.10',
    dutyPercentage:
      Number.isFinite(duty.dutyPercentage) && duty.dutyPercentage >= 0 && duty.dutyPercentage <= 100
        ? undefined
        : 'Enter 0 to 100',
  };
  const existing = dutyRates.find((rate) => rate.hsCode === dutyCode);

  const save = async () => {
    if (!rates || invalid) return;
    try {
      await updateConfig(rates).unwrap();
      setSaved(rates);
      toast.success(reviewedAt ? 'Import cost rates saved' : 'Rates reviewed and saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save import rates'));
    }
  };

  const saveDuty = async () => {
    setDutySubmitted(true);
    if (dutyErrors.hsCode || dutyErrors.dutyPercentage) return;
    try {
      await upsertDuty({ ...duty, hsCode: dutyCode, description: duty.description?.trim() }).unwrap();
      toast.success(existing ? `Duty rate for ${dutyCode} updated` : `Duty rate for ${dutyCode} added`);
      setDuty(emptyDuty);
      setDutySubmitted(false);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save duty rate'));
    }
  };

  const removeDuty = async (rate: DutyRate) => {
    const ok = await confirm({
      title: `Delete the duty rate for ${rate.hsCode}?`,
      message: 'The import calculator will no longer apply this rate to products with this HS code.',
      confirmLabel: 'Delete rate',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteDuty(rate.hsCode).unwrap();
      toast.success('Duty rate deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete duty rate'));
    }
  };

  const field = (key: NumberKey, label: string, unit: ReactNode, hint?: string) => (
    <FormField label={label} htmlFor={`ic-${key}`} error={errorFor(key)} hint={hint}>
      <div className="relative">
        <FormInput
          id={`ic-${key}`}
          type="number"
          min={0}
          max={limits[key]}
          step="any"
          inputMode="decimal"
          className="pr-14"
          value={rates && Number.isFinite(rates[key]) ? rates[key] : ''}
          aria-invalid={Boolean(errorFor(key)) || undefined}
          onChange={(event) =>
            setRates((current) => current && { ...current, [key]: event.target.value === '' ? Number.NaN : Number(event.target.value) })
          }
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-text">{unit}</span>
      </div>
    </FormField>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import costs"
        description={
          <>
            Your freight and import rates, used in quotation totals and the public{' '}
            <a href={`${publicSiteUrl}/import-calculator`} target="_blank" rel="noopener noreferrer" className="font-medium text-heading underline underline-offset-2">
              import calculator
            </a>{' '}
            only when you choose “Use my rates” below.
          </>
        }
        breadcrumbs={[{ label: 'Settings' }, { label: 'Import costs' }]}
      />

      <Alert tone="warning" title="Use confirmed figures only">
        Enter rates from current freight quotes and official tariff sources. Buyers rely on these estimates when
        planning orders.
      </Alert>

      {config && !reviewedAt && (
        <Alert tone="warning" title="These rates have not been reviewed">
          They are starter values and are not used anywhere. Check every figure against current quotes, then save them
          before you switch quotations to your rates.
        </Alert>
      )}

      <CostModeCard reviewed={Boolean(reviewedAt)} />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load the import settings"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        >
          Editing is turned off until they load, so nothing is overwritten.
        </Alert>
      )}

      {isLoading || !rates ? (
        !isError && (
          <Card>
            <CardBody>
              <SkeletonText lines={8} />
            </CardBody>
          </Card>
        )
      ) : (
        <Card>
          <CardHeader
            headingLevel={2}
            title="Rates"
            description={
              reviewedAt
                ? `Freight and fees are in the calculation currency. Last reviewed ${reviewedFormat.format(reviewedAt)}.`
                : 'Freight and fees are in the calculation currency. Not reviewed yet.'
            }
            actions={
              <div className="flex items-center gap-2 text-sm text-secondary-text">
                <span aria-hidden="true">Currency</span>
                <HeadlessSelect
                  aria-label="Currency"
                  size="sm"
                  className="w-24"
                  value={rates.defaultCurrency}
                  onChange={(value) => setRates({ ...rates, defaultCurrency: value as 'USD' | 'EUR' })}
                  options={[{ value: 'EUR', label: 'EUR' }, { value: 'USD', label: 'USD' }]}
                />
              </div>
            }
          />
          <CardBody className="space-y-6">
            <section aria-labelledby="ic-freight" className="space-y-3">
              <h3 id="ic-freight" className="text-eyebrow">Freight</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {field('seaFreightTwenty', 'Sea, 20′ container', currency)}
                {field('seaFreightForty', 'Sea, 40′ container', currency)}
                {field('airFreightPerCbm', 'Air', `${currency}/m³`)}
                {field('railFreightPerCbm', 'Rail', `${currency}/m³`)}
              </div>
            </section>
            <section aria-labelledby="ic-fees" className="space-y-3 border-t border-border-default pt-5">
              <h3 id="ic-fees" className="text-eyebrow">Fees and charges</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {field('insurancePercentage', 'Insurance', '%', 'Of goods + freight.')}
                {field('handlingFee', 'Handling fee', currency, 'Per shipment.')}
                {field('documentationFee', 'Documentation fee', currency, 'Per shipment.')}
                {field('agentCommission', 'Agent commission', '%', 'Of the goods value.')}
              </div>
            </section>
            <section aria-labelledby="ic-tax" className="space-y-3 border-t border-border-default pt-5">
              <h3 id="ic-tax" className="text-eyebrow">Tax and loading</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {field('vatRate', 'Import VAT', '%', 'On goods, freight, insurance, duty and fees.')}
                {field('freeSpacePercentage', 'Container free space', '%', 'Kept empty for loading gaps; 0–90.')}
              </div>
            </section>
          </CardBody>
          <CardFooter>
            <span className={`mr-auto text-sm ${invalid ? 'text-error' : 'text-secondary-text'}`} aria-live="polite">
              {invalid ? 'Fix the highlighted fields' : dirty ? 'Unsaved changes' : reviewedAt ? 'Saved' : 'Not reviewed yet'}
            </span>
            {dirty && (
              <Button variant="ghost" size="sm" disabled={saving} onClick={() => setRates(saved)}>
                Discard
              </Button>
            )}
            <EditOnly>
            <Button size="sm" disabled={!canSave || invalid || saving} loading={saving} loadingText="Saving…" onClick={() => void save()}>
              {reviewedAt || dirty ? 'Save rates' : 'Confirm these rates'}
            </Button>
            </EditOnly>
          </CardFooter>
        </Card>
      )}

      {config && (
        <Card>
          <CardHeader
            headingLevel={2}
            title="Customs duty by HS code"
            description="The calculator applies the rate that matches a product's HS code. Saving an existing code updates it."
          />
          <CardBody className="space-y-5">
            <form
              noValidate
              className="grid items-start gap-3 sm:grid-cols-[10rem_8rem_minmax(0,1fr)_auto]"
              onSubmit={(event) => {
                event.preventDefault();
                void saveDuty();
              }}
            >
              <FormField label="HS code" htmlFor="duty-code" error={dutySubmitted ? dutyErrors.hsCode : undefined}>
                <FormInput
                  id="duty-code"
                  value={duty.hsCode}
                  placeholder="6305.10"
                  inputMode="decimal"
                  className="font-mono"
                  aria-invalid={(dutySubmitted && Boolean(dutyErrors.hsCode)) || undefined}
                  onChange={(event) => setDuty({ ...duty, hsCode: event.target.value })}
                />
              </FormField>
              <FormField label="Duty" htmlFor="duty-rate" error={dutySubmitted ? dutyErrors.dutyPercentage : undefined}>
                <div className="relative">
                  <FormInput
                    id="duty-rate"
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    className="pr-8"
                    value={Number.isFinite(duty.dutyPercentage) ? duty.dutyPercentage : ''}
                    onChange={(event) => setDuty({ ...duty, dutyPercentage: event.target.value === '' ? Number.NaN : Number(event.target.value) })}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-text">%</span>
                </div>
              </FormField>
              <FormField label="Description" htmlFor="duty-desc">
                <FormInput
                  id="duty-desc"
                  value={duty.description ?? ''}
                  maxLength={300}
                  placeholder="e.g. Jute sacks and bags"
                  onChange={(event) => setDuty({ ...duty, description: event.target.value })}
                />
              </FormField>
              <div className="flex gap-2 sm:pt-[1.625rem]">
                <Button type="submit" variant="secondary" loading={savingDuty} loadingText="Saving…">
                  {existing ? 'Update' : 'Add rate'}
                </Button>
                {(duty.hsCode || duty.description) && (
                  <Button variant="ghost" onClick={() => { setDuty(emptyDuty); setDutySubmitted(false); }}>
                    Clear
                  </Button>
                )}
              </div>
            </form>

            <TableContainer label="Duty rates">
              <Table>
                <thead>
                  <tr>
                    <Th>HS code</Th>
                    <Th align="right">Duty</Th>
                    <Th>Description</Th>
                    <Th align="right"><span className="sr-only">Actions</span></Th>
                  </tr>
                </thead>
                <tbody>
                  {dutyRates.length === 0 ? (
                    <TableEmpty
                      colSpan={4}
                      icon="calculator"
                      title="No duty rates yet"
                      description="Add the HS codes used by your products."
                    />
                  ) : (
                    dutyRates.map((rate) => (
                      <tr key={rate.hsCode}>
                        <Td className="font-mono">{rate.hsCode}</Td>
                        <Td align="right" className="tabular-nums">{rate.dutyPercentage}%</Td>
                        <Td className="text-secondary-text">{rate.description || '—'}</Td>
                        <Td align="right">
                          <EditOnly>
                          <div className="inline-flex gap-1">
                            <IconButton
                              icon="pencil"
                              variant="ghost"
                              size="sm"
                              label={`Edit duty rate for ${rate.hsCode}`}
                              onClick={() => {
                                setDuty({ hsCode: rate.hsCode, dutyPercentage: rate.dutyPercentage, description: rate.description ?? '' });
                                setDutySubmitted(false);
                                document.getElementById('duty-rate')?.focus();
                              }}
                            />
                            <IconButton
                              icon="trash"
                              variant="ghost"
                              size="sm"
                              label={`Delete duty rate for ${rate.hsCode}`}
                              onClick={() => void removeDuty(rate)}
                            />
                          </div>
                          </EditOnly>
                        </Td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </TableContainer>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

const MODES: Array<{ value: ImportCostMode; title: string; body: string }> = [
  {
    value: 'buyer',
    title: 'Buyers add their own costs',
    body: 'Quotation totals are FOB plus loading port charges. Buyers enter their own freight, insurance, duty, clearance and inland costs in the landed-cost calculator.',
  },
  {
    value: 'admin-rates',
    title: 'Use my rates',
    body: 'Your reviewed freight and import rates are added to quotation totals as an estimate, and buyers see them pre-filled in the calculator. VAT is shown separately.',
  },
];

/** How quotation totals treat freight and import costs. */
function CostModeCard({ reviewed }: { reviewed: boolean }) {
  const readOnly = useReadOnly();
  const { data, isLoading } = useGetAppSettingsQuery();
  const [updateMode, { isLoading: saving }] = useUpdateImportCostModeMutation();
  const current: ImportCostMode = data?.data.importCostMode ?? 'buyer';

  const choose = async (mode: ImportCostMode) => {
    if (mode === current) return;
    try {
      await updateMode(mode).unwrap();
      toast.success(mode === 'buyer' ? 'Buyers now add their own costs' : 'Quotations now use your rates');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not change the setting'));
    }
  };

  return (
    <Card>
      <CardHeader
        headingLevel={2}
        title="Quotation totals"
        description="Applies to new quotations and to drafts when they are next saved. Sent quotations keep their figures."
      />
      <CardBody>
        {isLoading ? (
          <SkeletonText lines={3} />
        ) : (
          <fieldset disabled={readOnly || saving} aria-busy={saving || undefined}>
            <legend className="sr-only">How quotation totals treat freight and import costs</legend>
            <div className="grid gap-3 md:grid-cols-2">
              {MODES.map((mode) => {
                const locked = mode.value === 'admin-rates' && !reviewed;
                const selected = current === mode.value;
                return (
                  <label
                    key={mode.value}
                    className={`flex gap-3 rounded-lg border p-4 transition-colors ${
                      selected ? 'border-accent bg-accent-muted/40 ring-1 ring-accent' : 'border-border-default'
                    } ${locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:border-border-strong'}`}
                  >
                    <input
                      type="radio"
                      name="import-cost-mode"
                      className="mt-1 h-4 w-4"
                      checked={selected}
                      disabled={locked}
                      onChange={() => void choose(mode.value)}
                    />
                    <span className="min-w-0">
                      <span className="block font-medium text-heading">{mode.title}</span>
                      <span className="mt-1 block text-sm text-secondary-text">{mode.body}</span>
                      {locked && (
                        <span className="mt-2 block text-xs font-medium text-heading">
                          Review and save the rates below to turn this on.
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
      </CardBody>
    </Card>
  );
}
