import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAppSelector } from '@/store';
import {
  useGetAppSettingsQuery,
  useUpdateBusinessModeMutation,
  useUpdateContainerSettingsMutation,
  useUpdateQuotationSettingsMutation,
  useUpdateEmailConfigMutation,
  useSendTestEmailMutation,
  useUpdateFxRatesMutation,
  useUpdatePricingMutation,
} from '@/services/api';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  PageHeader,
  SkeletonText,
  useConfirm,
  TabPanel,
  Tabs,
} from '@/components/ui';
import type { AppSettings } from '@/types';
import { TwoFactorCard } from '@/components/security/TwoFactorCard';
import { getErrorMessage } from '@/utils';
import { usePermissions } from '@/hooks/usePermissions';

/* ------------------------------------------------------------------ helpers */

/** Local copy of one settings section, with a saved baseline to detect unsaved edits. */
function useDraft<T>(source: T | undefined, fallback: T) {
  const [value, setValue] = useState<T>(source ?? fallback);
  const [saved, setSaved] = useState<T>(source ?? fallback);
  // Compare by content: callers may build a new object on every render.
  const sourceKey = source === undefined ? '' : JSON.stringify(source);
  useEffect(() => {
    if (!sourceKey) return;
    const next = JSON.parse(sourceKey) as T;
    setValue(next);
    setSaved(next);
  }, [sourceKey]);
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);
  return { value, setValue, dirty, markSaved: () => setSaved(value), reset: () => setValue(saved) };
}

function SectionFooter({
  dirty,
  invalidMessage,
  saving,
  onSave,
  onReset,
  label,
}: {
  dirty: boolean;
  invalidMessage?: string;
  saving: boolean;
  onSave: () => void;
  onReset: () => void;
  label: string;
}) {
  const { canEdit } = usePermissions();
  if (!canEdit('settings')) {
    return (
      <CardFooter>
        <span className="mr-auto text-sm text-secondary-text">View only. Your role cannot change these settings.</span>
      </CardFooter>
    );
  }
  return (
    <CardFooter>
      <span className={`mr-auto text-sm ${invalidMessage ? 'text-error' : 'text-secondary-text'}`} aria-live="polite">
        {invalidMessage ?? (dirty ? 'Unsaved changes' : 'Saved')}
      </span>
      {dirty && (
        <Button variant="ghost" size="sm" onClick={onReset} disabled={saving}>
          Discard
        </Button>
      )}
      <Button size="sm" disabled={!dirty || saving || Boolean(invalidMessage)} loading={saving} loadingText="Saving…" onClick={onSave}>
        {label}
      </Button>
    </CardFooter>
  );
}

const numberValue = (raw: string) => (raw === '' ? Number.NaN : Number(raw));
const fmt = (value: number, digits = 2) =>
  Number.isFinite(value) ? value.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '—';

const sections = [
  ['profile', 'Account and security'],
  ['business', 'Business mode'],
  ['pricing', 'Price visibility'],
  ['currency', 'Currency and payment'],
  ['containers', 'Containers'],
  ['quotations', 'Quotation numbers'],
  ['email', 'Email'],
] as const;
type SectionId = (typeof sections)[number][0];

/* --------------------------------------------------------------------- page */

export function SettingsPage() {
  const { can } = usePermissions();
  const canSeeSettings = can('settings');
  const { data, isLoading, isError, refetch } = useGetAppSettingsQuery(undefined, { skip: !canSeeSettings });
  const settings = canSeeSettings ? data?.data : undefined;
  const visibleSections = canSeeSettings ? sections : sections.filter(([id]) => id === 'profile');
  const [tab, setTab] = useState<SectionId>(() => {
    if (!canSeeSettings) return 'profile';
    const hash = window.location.hash.slice(1);
    return sections.some(([id]) => id === hash) ? (hash as SectionId) : 'business';
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="General settings"
        description="Business mode, who sees prices, currency, container sizes, quotation numbering and email."
        breadcrumbs={[{ label: 'Settings' }, { label: 'General settings' }]}
      />

      <Tabs
        label="Settings sections"
        value={tab}
        onChange={setTab}
        tabs={visibleSections.map(([id, label]) => ({ id, label }))}
      />

      <TabPanel id="profile" active={tab === 'profile'}>
        <div className="space-y-6">
          <ProfileCard />
          <TwoFactorCard />
        </div>
      </TabPanel>

      {canSeeSettings && tab !== 'profile' && isError && (
        <Alert
          tone="danger"
          title="Could not load the settings"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        >
          Editing is turned off until the saved settings load, so nothing is overwritten.
        </Alert>
      )}

      {canSeeSettings && tab !== 'profile' && isLoading && (
        <Card>
          <CardBody>
            <SkeletonText lines={10} />
          </CardBody>
        </Card>
      )}

      {settings && (
        <>
          {/* Panels stay mounted, so unsaved edits survive switching tabs. */}
          <TabPanel id="business" active={tab === 'business'}>
            <BusinessModeCard settings={settings} />
          </TabPanel>
          <TabPanel id="pricing" active={tab === 'pricing'}>
            <PricingCard settings={settings} />
          </TabPanel>
          <TabPanel id="currency" active={tab === 'currency'}>
            <CurrencyCard settings={settings} />
          </TabPanel>
          <TabPanel id="containers" active={tab === 'containers'}>
            <ContainerCard settings={settings} />
          </TabPanel>
          <TabPanel id="quotations" active={tab === 'quotations'}>
            <QuotationCard settings={settings} />
          </TabPanel>
          <TabPanel id="email" active={tab === 'email'}>
            <EmailCard settings={settings} />
          </TabPanel>
        </>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- sections */

function Section({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-24">
      {children}
    </Card>
  );
}

function ProfileCard() {
  const user = useAppSelector((state) => state.auth.user);
  const rows: [string, ReactNode][] = [
    ['Name', user?.name ?? '—'],
    ['Email', user?.email ?? '—'],
    ['Role', user ? <Badge key="role" tone="brand" className="capitalize">{user.role.replace(/_/g, ' ')}</Badge> : '—'],
    ['Language', user?.preferredLanguage?.toUpperCase() ?? '—'],
  ];
  return (
    <Section id="profile">
      <CardHeader headingLevel={2} title="Your account" description="The account you are signed in with." />
      <CardBody>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-text">{label}</dt>
              <dd className="mt-0.5 font-medium text-heading">{value}</dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Section>
  );
}

function BusinessModeCard({ settings }: { settings: AppSettings }) {
  const [update, { isLoading }] = useUpdateBusinessModeMutation();
  const draft = useDraft(settings.businessMode, { b2b: true, b2c: true });
  const { b2b, b2c } = draft.value;
  const invalid = !b2b && !b2c ? 'Keep at least one mode switched on' : undefined;

  const save = async () => {
    try {
      await update(draft.value).unwrap();
      draft.markSaved();
      toast.success('Business mode saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save business mode'));
    }
  };

  const option = (key: 'b2b' | 'b2c', title: string, text: string) => (
    <label
      className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors ${
        draft.value[key] ? 'border-primary-300 bg-primary-50' : 'border-border-default hover:border-primary-200'
      }`}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4"
        checked={draft.value[key]}
        onChange={(event) => draft.setValue({ ...draft.value, [key]: event.target.checked })}
      />
      <span>
        <span className="block font-medium text-heading">{title}</span>
        <span className="mt-0.5 block text-sm text-secondary-text">{text}</span>
      </span>
    </label>
  );

  return (
    <Section id="business">
      <CardHeader headingLevel={2} title="Business mode" description="Which ways of buying are open on the website." />
      <CardBody className="grid gap-3 sm:grid-cols-2">
        {option('b2b', 'B2B quotations', 'Wholesale buyers request quotations. B2B-only checkout is in USDT at the rate below.')}
        {option('b2c', 'B2C direct purchase', 'Shoppers buy online and choose EUR, USD or GBP.')}
      </CardBody>
      <SectionFooter
        dirty={draft.dirty}
        invalidMessage={invalid}
        saving={isLoading}
        onSave={() => void save()}
        onReset={draft.reset}
        label="Save business mode"
      />
    </Section>
  );
}

type Visibility = NonNullable<AppSettings['pricing']>['visibility'];

function PricingCard({ settings }: { settings: AppSettings }) {
  const [update, { isLoading }] = useUpdatePricingMutation();
  const confirm = useConfirm();
  const draft = useDraft<{ visibility: Visibility }>(
    { visibility: settings.pricing?.visibility ?? 'approved' },
    { visibility: 'approved' },
  );

  const save = async () => {
    if (draft.value.visibility === 'public') {
      const ok = await confirm({
        title: 'Show prices to everyone?',
        message: 'Wholesale prices will be visible to every visitor, including competitors, without signing in.',
        confirmLabel: 'Show prices to everyone',
        danger: true,
      });
      if (!ok) return;
    }
    try {
      await update(draft.value).unwrap();
      draft.markSaved();
      toast.success('Price visibility saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save price visibility'));
    }
  };

  const option = (value: Visibility, title: string, text: string) => (
    <label
      className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors ${
        draft.value.visibility === value ? 'border-primary-300 bg-primary-50' : 'border-border-default hover:border-primary-200'
      }`}
    >
      <input
        type="radio"
        name="price-visibility"
        className="mt-0.5 h-4 w-4"
        checked={draft.value.visibility === value}
        onChange={() => draft.setValue({ visibility: value })}
      />
      <span>
        <span className="block font-medium text-heading">{title}</span>
        <span className="mt-0.5 block text-sm text-secondary-text">{text}</span>
      </span>
    </label>
  );

  return (
    <Section id="pricing">
      <CardHeader headingLevel={2} title="Who can see prices" description="Applied by the server to the website, cart, checkout and quotation previews." />
      <CardBody className="space-y-4">
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Who can see prices</legend>
          {option('approved', 'Approved buyers only', 'Visitors see products without prices. New buyers register and wait for your approval under Users.')}
          {option('public', 'Everyone', 'All visitors see prices without signing in. Choose this only for open retail (B2C).')}
        </fieldset>
        <p className="text-sm text-secondary-text">
          Staff always see prices. Quotations you have sent stay visible to the buyer they were sent to.{' '}
          <Link to="/users" className="font-medium text-primary-700 underline-offset-2 hover:underline">Review waiting buyers</Link>
        </p>
      </CardBody>
      <SectionFooter
        dirty={draft.dirty}
        saving={isLoading}
        onSave={() => void save()}
        onReset={draft.reset}
        label="Save price visibility"
      />
    </Section>
  );
}

function CurrencyCard({ settings }: { settings: AppSettings }) {
  const [update, { isLoading }] = useUpdateFxRatesMutation();
  const confirm = useConfirm();
  const draft = useDraft(
    settings.fxRates
      ? {
          usdtToEur: settings.fxRates.usdtToEur,
          usdPerEur: settings.fxRates.usdPerEur,
          gbpPerEur: settings.fxRates.gbpPerEur,
          usdtWalletAddress: settings.fxRates.usdtWalletAddress ?? '',
        }
      : undefined,
    { usdtToEur: Number.NaN, usdPerEur: Number.NaN, gbpPerEur: Number.NaN, usdtWalletAddress: '' },
  );
  const { usdtToEur, usdPerEur, gbpPerEur, usdtWalletAddress } = draft.value;
  const savedWallet = settings.fxRates?.usdtWalletAddress ?? '';
  const walletChanged = usdtWalletAddress.trim() !== savedWallet.trim();

  const rateError = (value: number) =>
    !Number.isFinite(value) || value <= 0 ? 'Enter a rate above 0' : value > 100 ? 'Must be 100 or less' : undefined;
  const errors = { usdtToEur: rateError(usdtToEur), usdPerEur: rateError(usdPerEur), gbpPerEur: rateError(gbpPerEur) };
  const invalid = Object.values(errors).some(Boolean) ? 'Fix the highlighted rates' : undefined;

  const save = async () => {
    if (walletChanged) {
      const ok = await confirm({
        title: 'Change the payment wallet?',
        message: (
          <>
            B2B buyers will be told to send USDT to this address. Check it character by character: payments
            sent to a wrong address cannot be recovered.
            <span className="mt-2 block break-all rounded-md bg-surface-foreground p-2 font-mono text-xs text-heading">
              {usdtWalletAddress.trim() || '(no address — the wallet is removed from checkout)'}
            </span>
          </>
        ),
        confirmLabel: 'Change wallet',
        danger: true,
      });
      if (!ok) return;
    }
    try {
      await update({ ...draft.value, usdtWalletAddress: usdtWalletAddress.trim() }).unwrap();
      draft.markSaved();
      toast.success('Currency settings saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save currency settings'));
    }
  };

  const rateField = (key: 'usdtToEur' | 'usdPerEur' | 'gbpPerEur', label: string) => (
    <FormField label={label} htmlFor={`fx-${key}`} error={errors[key]}>
      <FormInput
        id={`fx-${key}`}
        type="number"
        min={0.0001}
        max={100}
        step="0.0001"
        inputMode="decimal"
        value={Number.isFinite(draft.value[key]) ? draft.value[key] : ''}
        aria-invalid={Boolean(errors[key]) || undefined}
        onChange={(event) => draft.setValue({ ...draft.value, [key]: numberValue(event.target.value) })}
      />
    </FormField>
  );

  return (
    <Section id="currency">
      <CardHeader
        headingLevel={2}
        title="Currency and payment"
        description="Catalogue prices are stored in EUR. These rates convert them at checkout; update them when the market moves."
      />
      <CardBody className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          {rateField('usdtToEur', '1 USDT = … EUR')}
          {rateField('usdPerEur', '1 EUR = … USD')}
          {rateField('gbpPerEur', '1 EUR = … GBP')}
        </div>
        <div className="rounded-lg bg-surface-foreground px-4 py-3 text-sm text-secondary-text">
          Check: €100.00 = <strong className="text-heading">{usdtToEur > 0 ? fmt(100 / usdtToEur) : '—'} USDT</strong>
          {' · '}$<strong className="text-heading">{fmt(100 * usdPerEur)}</strong>
          {' · '}£<strong className="text-heading">{fmt(100 * gbpPerEur)}</strong>
        </div>
        <FormField
          label="USDT wallet address"
          htmlFor="fx-wallet"
          hint="Shown to B2B buyers at checkout. Include the network (TRC20 or ERC20) in your payment instructions."
        >
          <FormInput
            id="fx-wallet"
            value={usdtWalletAddress}
            placeholder="Wallet address"
            spellCheck={false}
            autoComplete="off"
            className="font-mono"
            onChange={(event) => draft.setValue({ ...draft.value, usdtWalletAddress: event.target.value })}
          />
        </FormField>
        {walletChanged && (
          <Alert tone="warning">The wallet address has changed. You will be asked to confirm it before saving.</Alert>
        )}
        {settings.fxRates?.updatedAt && (
          <p className="text-xs text-muted-text">
            Rates last updated {new Date(settings.fxRates.updatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        )}
      </CardBody>
      <SectionFooter
        dirty={draft.dirty}
        invalidMessage={invalid}
        saving={isLoading}
        onSave={() => void save()}
        onReset={draft.reset}
        label="Save currency settings"
      />
    </Section>
  );
}

// Same defaults as the server (gbljute_backend/src/utils/container.ts), for settings saved before 40′ HC and payloads existed.
const DEFAULT_HIGH_CUBE = { length: 1203, width: 235, height: 269 };
const DEFAULT_PAYLOAD_KG = { twentyFoot: 28200, fortyFoot: 26700, fortyHighCube: 26500 };

function ContainerCard({ settings }: { settings: AppSettings }) {
  const [update, { isLoading }] = useUpdateContainerSettingsMutation();
  const initial = {
    twentyFoot: settings.container.twentyFoot,
    fortyFoot: settings.container.fortyFoot,
    fortyHighCube: settings.container.fortyHighCube ?? DEFAULT_HIGH_CUBE,
    freeSpacePct: settings.container.freeSpacePct,
    payloadKg: settings.container.payloadKg ?? DEFAULT_PAYLOAD_KG,
  };
  const draft = useDraft(initial, initial);
  const { freeSpacePct, payloadKg } = draft.value;
  type Size = 'twentyFoot' | 'fortyFoot' | 'fortyHighCube';
  type Dim = 'length' | 'width' | 'height';
  const dimLabel: Record<Dim, string> = { length: 'Length', width: 'Width', height: 'Height' };

  const dims = (size: Size) => draft.value[size];
  const dimsValid = (size: Size) => (['length', 'width', 'height'] as Dim[]).every((d) => Number.isFinite(dims(size)[d]) && dims(size)[d] > 0);
  // Same formula as the server: L × W × H (cm) ÷ 1,000,000, minus the free-space allowance.
  const cbm = (size: Size) => (dimsValid(size) ? (dims(size).length * dims(size).width * dims(size).height) / 1_000_000 : Number.NaN);
  const usable = (size: Size) => cbm(size) * (1 - Math.min(90, Math.max(0, freeSpacePct)) / 100);
  const freeInvalid = !Number.isFinite(freeSpacePct) || freeSpacePct < 0 || freeSpacePct > 90;
  const payloadInvalid = (size: Size) => !Number.isFinite(payloadKg[size]) || payloadKg[size] <= 0 || payloadKg[size] > 40000;
  const invalid = !dimsValid('twentyFoot') || !dimsValid('fortyFoot') || !dimsValid('fortyHighCube')
    ? 'Every dimension must be above 0'
    : freeInvalid
      ? 'Free space must be between 0 and 90%'
      : payloadInvalid('twentyFoot') || payloadInvalid('fortyFoot') || payloadInvalid('fortyHighCube')
        ? 'Each payload must be between 1 and 40,000 kg'
        : undefined;

  const setDim = (size: Size, dim: Dim, raw: string) =>
    draft.setValue({ ...draft.value, [size]: { ...dims(size), [dim]: numberValue(raw) } });

  const save = async () => {
    try {
      await update(draft.value).unwrap();
      draft.markSaved();
      toast.success('Container settings saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save container settings'));
    }
  };

  const row = (size: Size, label: string) => (
    <fieldset className="grid items-end gap-3 sm:grid-cols-[7rem_repeat(4,minmax(0,1fr))_9rem]">
      <legend className="sr-only">{label} inside dimensions</legend>
      <span className="pb-2 text-sm font-medium text-heading" aria-hidden="true">{label}</span>
      {(['length', 'width', 'height'] as Dim[]).map((dim) => (
        <FormField key={dim} label={`${dimLabel[dim]} (cm)`} htmlFor={`c-${size}-${dim}`}>
          <FormInput
            id={`c-${size}-${dim}`}
            type="number"
            min={1}
            inputMode="numeric"
            value={Number.isFinite(dims(size)[dim]) ? dims(size)[dim] : ''}
            aria-invalid={!(dims(size)[dim] > 0) || undefined}
            onChange={(event) => setDim(size, dim, event.target.value)}
          />
        </FormField>
      ))}
      <FormField label="Max payload (kg)" htmlFor={`c-${size}-payload`}>
        <FormInput
          id={`c-${size}-payload`}
          type="number"
          min={1}
          max={40000}
          inputMode="numeric"
          value={Number.isFinite(payloadKg[size]) ? payloadKg[size] : ''}
          aria-invalid={payloadInvalid(size) || undefined}
          onChange={(event) =>
            draft.setValue({ ...draft.value, payloadKg: { ...payloadKg, [size]: numberValue(event.target.value) } })
          }
        />
      </FormField>
      <div className="pb-2 text-sm">
        <span className="block tabular-nums text-heading">{fmt(cbm(size))} m³</span>
        <span className="block text-xs tabular-nums text-muted-text">{fmt(usable(size))} m³ usable</span>
      </div>
    </fieldset>
  );

  return (
    <Section id="containers">
      <CardHeader
        headingLevel={2}
        title="Containers"
        description="Inside dimensions and maximum cargo weight, used by the website's CBM and container calculator. Buyers always see the result as an estimate."
      />
      <CardBody className="space-y-5">
        {row('twentyFoot', "20′ GP")}
        {row('fortyFoot', "40′ GP")}
        {row('fortyHighCube', "40′ HC")}
        <p className="text-xs text-muted-text">
          Payloads start from typical published figures. Shipping lines differ, so check them with your forwarder.
        </p>
        <div className="max-w-xs">
          <FormField
            label="Free space allowance (%)"
            htmlFor="c-free"
            hint="Kept empty for loading gaps; 0–90."
            error={freeInvalid ? 'Enter 0 to 90' : undefined}
          >
            <FormInput
              id="c-free"
              type="number"
              min={0}
              max={90}
              value={Number.isFinite(freeSpacePct) ? freeSpacePct : ''}
              aria-invalid={freeInvalid || undefined}
              onChange={(event) => draft.setValue({ ...draft.value, freeSpacePct: numberValue(event.target.value) })}
            />
          </FormField>
        </div>
      </CardBody>
      <SectionFooter
        dirty={draft.dirty}
        invalidMessage={invalid}
        saving={isLoading}
        onSave={() => void save()}
        onReset={draft.reset}
        label="Save containers"
      />
    </Section>
  );
}

function QuotationCard({ settings }: { settings: AppSettings }) {
  const [update, { isLoading }] = useUpdateQuotationSettingsMutation();
  const draft = useDraft(settings.quotation, settings.quotation);
  const { prefix, validDays, autoGenerate } = draft.value;
  const prefixError = !prefix.trim() ? 'Enter a prefix' : prefix.trim().length > 12 ? 'Use 12 characters or fewer' : undefined;
  const daysError = !Number.isInteger(validDays) || validDays < 1 || validDays > 365 ? 'Enter 1 to 365 days' : undefined;

  const save = async () => {
    try {
      await update({ ...draft.value, prefix: prefix.trim() }).unwrap();
      draft.markSaved();
      toast.success('Quotation settings saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save quotation settings'));
    }
  };

  return (
    <Section id="quotations">
      <CardHeader
        headingLevel={2}
        title="Quotation numbers"
        description={
          <>
            Numbering and validity for new quotations. The letterhead and terms are edited in{' '}
            <Link to="/quotations/template" className="font-medium text-heading underline underline-offset-2">Quotation PDF</Link>.
          </>
        }
      />
      <CardBody className="grid gap-4 sm:grid-cols-3">
        <FormField label="Number prefix" htmlFor="q-prefix" error={prefixError}>
          <FormInput
            id="q-prefix"
            value={prefix}
            maxLength={12}
            className="uppercase"
            aria-invalid={Boolean(prefixError) || undefined}
            onChange={(event) => draft.setValue({ ...draft.value, prefix: event.target.value.toUpperCase() })}
          />
        </FormField>
        <FormField label="Valid for (days)" htmlFor="q-days" error={daysError}>
          <FormInput
            id="q-days"
            type="number"
            min={1}
            max={365}
            step={1}
            value={Number.isFinite(validDays) ? validDays : ''}
            aria-invalid={Boolean(daysError) || undefined}
            onChange={(event) => draft.setValue({ ...draft.value, validDays: numberValue(event.target.value) })}
          />
        </FormField>
        <label className="flex items-center gap-2 self-end pb-2.5 text-sm text-heading">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={autoGenerate}
            onChange={(event) => draft.setValue({ ...draft.value, autoGenerate: event.target.checked })}
          />
          Number quotations automatically
        </label>
      </CardBody>
      <SectionFooter
        dirty={draft.dirty}
        invalidMessage={prefixError || daysError ? 'Fix the highlighted fields' : undefined}
        saving={isLoading}
        onSave={() => void save()}
        onReset={draft.reset}
        label="Save quotation settings"
      />
    </Section>
  );
}

const EMAIL_PLACEHOLDERS: [string, string][] = [
  ['{number}', 'Quotation number'],
  ['{clientName}', 'Contact name'],
  ['{company}', 'Company (or contact name)'],
  ['{validDays}', 'Days the quote is valid'],
  ['{validUntil}', 'Valid-until date'],
];

/** Mirrors the server's placeholder filling, for the preview only. */
const previewText = (template: string, validDays: number) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    ({
      number: 'QT-2026-0042',
      clientName: 'Anna de Vries',
      company: 'Natural Living B.V.',
      validDays: String(validDays),
      validUntil: new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(new Date(Date.now() + validDays * 86_400_000)),
    })[key] ?? match,
  );

function EmailCard({ settings }: { settings: AppSettings }) {
  const [update, { isLoading }] = useUpdateEmailConfigMutation();
  const [sendTest, { isLoading: testing }] = useSendTestEmailMutation();
  const validDays = settings.quotation?.validDays ?? 30;
  const draft = useDraft(
    {
      quotationSubject: settings.emailConfig?.quotationSubject ?? '',
      quotationTemplate: settings.emailConfig?.quotationTemplate ?? '',
      adminEmail: settings.emailConfig?.adminEmail ?? '',
    },
    { quotationSubject: '', quotationTemplate: '', adminEmail: '' },
  );
  const { quotationSubject, quotationTemplate, adminEmail } = draft.value;
  const subjectError = quotationSubject.trim().length < 3 ? 'Use at least 3 characters' : undefined;
  const emailError = adminEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim()) ? 'Enter a valid email address' : undefined;

  const save = async () => {
    try {
      await update({
        quotationSubject: quotationSubject.trim(),
        quotationTemplate,
        adminEmail: adminEmail.trim(),
      }).unwrap();
      draft.markSaved();
      toast.success('Email settings saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save email settings'));
    }
  };

  const test = async () => {
    try {
      const response = await sendTest().unwrap();
      toast.success(`Test email sent to ${response.data.to}. Check the inbox and spam folder.`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'The test email could not be sent'));
    }
  };

  return (
    <Section id="email">
      <CardHeader headingLevel={2} title="Email" description="Quotation email text and the address for staff notifications." />
      <CardBody className="space-y-4">
        <FormField label="Quotation email subject" htmlFor="e-subject" error={subjectError}>
          <FormInput
            id="e-subject"
            value={quotationSubject}
            maxLength={200}
            aria-invalid={Boolean(subjectError) || undefined}
            onChange={(event) => draft.setValue({ ...draft.value, quotationSubject: event.target.value })}
          />
        </FormField>
        <FormField label="Quotation email text" htmlFor="e-body" hint={`${quotationTemplate.length} / 8000 characters`}>
          <FormTextarea
            id="e-body"
            rows={6}
            maxLength={8000}
            value={quotationTemplate}
            onChange={(event) => draft.setValue({ ...draft.value, quotationTemplate: event.target.value })}
          />
        </FormField>
        <div>
          <p className="text-eyebrow">Placeholders</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {EMAIL_PLACEHOLDERS.map(([token, label]) => (
              <li key={token} className="rounded-md border border-border-default bg-muted px-2 py-1 text-xs">
                <code className="font-mono text-heading">{token}</code> <span className="text-muted-text">{label}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-border-default bg-muted/60 p-4">
          <p className="text-eyebrow">Preview</p>
          <p className="mt-2 text-sm font-semibold text-heading">{previewText(quotationSubject, validDays) || '—'}</p>
          <p className="mt-2 whitespace-pre-line text-sm text-secondary-text">{previewText(quotationTemplate, validDays)}</p>
          <p className="mt-3 text-xs text-muted-text">The quotation PDF is attached. A personal note added when sending appears below this text.</p>
        </div>
        <div className="max-w-md">
          <FormField label="Staff notification email" htmlFor="e-admin" error={emailError}>
            <FormInput
              id="e-admin"
              type="email"
              autoComplete="email"
              value={adminEmail}
              aria-invalid={Boolean(emailError) || undefined}
              onChange={(event) => draft.setValue({ ...draft.value, adminEmail: event.target.value })}
            />
          </FormField>
          <p className="mt-1 text-xs text-muted-text">
            New quotation requests, trade buyers to review, wholesale enquiries and low-stock alerts go here. Left empty, the address set on the server is used.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-border-default pt-4">
          <Button variant="secondary" icon="mail" loading={testing} loadingText="Sending…" disabled={draft.dirty} onClick={() => void test()}>
            Send test email to me
          </Button>
          <span className="text-xs text-muted-text">
            {draft.dirty ? 'Save your changes first.' : 'Sends a sample quotation email to your own address, to check delivery and wording.'}
          </span>
        </div>
      </CardBody>
      <SectionFooter
        dirty={draft.dirty}
        invalidMessage={subjectError || emailError ? 'Fix the highlighted fields' : undefined}
        saving={isLoading}
        onSave={() => void save()}
        onReset={draft.reset}
        label="Save email settings"
      />
    </Section>
  );
}
