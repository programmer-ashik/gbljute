import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useGetAppSettingsQuery,
  useUpdateQuotationPdfTemplateMutation,
} from '@/services/api';
import { ImageField } from '@/components/media/ImageField';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  PageHeader,
  SkeletonText,
} from '@/components/ui';
import { API_BASE_URL } from '@/utils/constants';
import { getAccessToken } from '@/utils/storage';
import { getErrorMessage } from '@/utils';
import type { AppSettings } from '@/types';

type Template = NonNullable<AppSettings['quotationPdfTemplate']>;
type TextKey = {
  [K in keyof Template]: Template[K] extends string ? K : never;
}[keyof Template];

const empty: Template = {
  companyName: 'GBL Jute',
  logoUrl: '',
  address: '',
  phone: '',
  email: '',
  website: '',
  taxId: '',
  documentTitle: 'Quotation',
  incoterms: 'FOB',
  currencyNote: 'Prices in EUR, FOB Chattogram',
  paymentTerms: '30% T/T deposit, 70% against B/L copy',
  leadTime: '45–60 days after deposit and artwork approval',
  bankName: '',
  bankAccount: '',
  bankSwift: '',
  bankIban: '',
  showBankDetails: true,
  terms: '',
  footerNote: 'Thank you for your business.',
  preparedBy: '',
  accentColor: '#3d5a45',
};

const HEX = /^#[0-9a-f]{6}$/i;

export function QuotationTemplatePage() {
  const { data, isLoading: loading, isError, refetch } = useGetAppSettingsQuery();
  const [save, { isLoading: saving }] = useUpdateQuotationPdfTemplateMutation();
  const [form, setForm] = useState<Template>(empty);
  const [baseline, setBaseline] = useState<Template>(empty);
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => {
    if (!data?.data) return;
    const stored = { ...empty, ...data.data.quotationPdfTemplate };
    setForm(stored);
    setBaseline(stored);
  }, [data]);

  const ready = Boolean(data?.data);
  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(baseline), [form, baseline]);
  const companyMissing = !form.companyName.trim();
  const colourInvalid = Boolean(form.accentColor) && !HEX.test(form.accentColor);
  const blocked = !ready || saving || previewing || companyMissing || colourInvalid;

  const set = <K extends keyof Template>(key: K, value: Template[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const persist = async () => {
    await save(form).unwrap();
    setBaseline(form);
  };

  const onSave = async () => {
    try {
      await persist();
      toast.success('Template saved. New quotation PDFs use this letterhead.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save template'));
    }
  };

  const onPreview = async () => {
    setPreviewing(true);
    try {
      if (dirty) await persist();
      const token = getAccessToken();
      const response = await fetch(`${API_BASE_URL}/settings/quotation-template/preview`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) throw new Error('Could not generate the preview PDF');
      const url = URL.createObjectURL(await response.blob());
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not preview PDF'));
    } finally {
      setPreviewing(false);
    }
  };

  const text = (key: TextKey, label: string, opts: { type?: string; placeholder?: string; hint?: string; required?: boolean } = {}) => {
    const id = `qt-${key}`;
    const invalid = opts.required && !form[key].trim();
    return (
      <FormField label={label} htmlFor={id} hint={opts.hint} required={opts.required} error={invalid ? `${label} is required` : undefined}>
        <FormInput
          id={id}
          type={opts.type ?? 'text'}
          value={form[key]}
          placeholder={opts.placeholder}
          aria-invalid={invalid || undefined}
          onChange={(e) => set(key, e.target.value)}
        />
      </FormField>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quotation PDF template"
        description="The letterhead, commercial terms and bank details printed on every quotation PDF. Product lines always print as a table: title, image, materials, size, unit, carton packing, CBM, FOB set price, 40′ HQ capacity and comments."
        breadcrumbs={[{ label: 'Documents' }, { label: 'Quotation PDF' }]}
      />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load the saved template"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        >
          Saving is turned off until the current template loads, so nothing is overwritten.
        </Alert>
      )}

      {loading ? (
        <Card><CardBody><SkeletonText lines={8} /></CardBody></Card>
      ) : (
        <>
          <Card>
            <CardHeader headingLevel={2} title="Company letterhead" description="Shown at the top of every page." />
            <CardBody className="space-y-5">
              <div className="max-w-md">
                <ImageField
                  label="Company logo"
                  guide="quotationLogo"
                  url={form.logoUrl}
                  onChange={(logoUrl) => set('logoUrl', logoUrl)}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {text('companyName', 'Company name', { required: true })}
                {text('documentTitle', 'Document title', { placeholder: 'Quotation' })}
                {text('phone', 'Phone', { type: 'tel' })}
                {text('email', 'Email', { type: 'email' })}
                {text('website', 'Website', { type: 'url', placeholder: 'https://' })}
                {text('taxId', 'VAT / tax ID')}
              </div>
              <FormField label="Company address" htmlFor="qt-address">
                <FormTextarea
                  id="qt-address"
                  rows={3}
                  value={form.address}
                  onChange={(e) => set('address', e.target.value)}
                  placeholder="Street, city, country"
                />
              </FormField>
              <FormField
                label="Accent colour"
                htmlFor="qt-accentColor"
                hint="Used for headings and table rules. Hex format, e.g. #1f3d2b."
                error={colourInvalid ? 'Use a hex colour such as #1f3d2b' : undefined}
              >
                <div className="flex max-w-xs items-center gap-3">
                  <input
                    type="color"
                    aria-label="Pick accent colour"
                    value={HEX.test(form.accentColor) ? form.accentColor : '#3d5a45'}
                    onChange={(e) => set('accentColor', e.target.value)}
                    className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-border-default bg-surface-card p-1"
                  />
                  <FormInput
                    id="qt-accentColor"
                    value={form.accentColor}
                    aria-invalid={colourInvalid || undefined}
                    onChange={(e) => set('accentColor', e.target.value)}
                  />
                </div>
              </FormField>
            </CardBody>
          </Card>

          <Card>
            <CardHeader headingLevel={2} title="Commercial terms" description="Printed below the product table." />
            <CardBody className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {text('incoterms', 'Incoterms', { placeholder: 'FOB' })}
                {text('currencyNote', 'Price note')}
                {text('paymentTerms', 'Payment terms')}
                {text('leadTime', 'Lead time')}
                {text('preparedBy', 'Prepared by', { hint: 'Name or team shown as the sender.' })}
                {text('footerNote', 'Footer note')}
              </div>
              <FormField label="Terms and conditions" htmlFor="qt-terms">
                <FormTextarea id="qt-terms" rows={5} value={form.terms} onChange={(e) => set('terms', e.target.value)} />
              </FormField>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              headingLevel={2}
              title="Bank details"
              description="For deposit and balance payments."
              actions={
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-heading">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={form.showBankDetails}
                    onChange={(e) => set('showBankDetails', e.target.checked)}
                  />
                  Show on PDF
                </label>
              }
            />
            <CardBody>
              {!form.showBankDetails && (
                <p className="mb-4 text-sm text-secondary-text">Hidden on the PDF. The details stay saved here.</p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {text('bankName', 'Bank name')}
                {text('bankAccount', 'Account number')}
                {text('bankIban', 'IBAN')}
                {text('bankSwift', 'SWIFT / BIC')}
              </div>
            </CardBody>
          </Card>
        </>
      )}

      <div className="sticky bottom-0 z-20 rounded-xl border border-border-default bg-surface-card/95 px-5 py-3 shadow-popover backdrop-blur">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p className="mr-auto text-sm text-secondary-text" aria-live="polite">
            {!ready ? 'Waiting for the saved template…' : dirty ? 'Unsaved changes' : 'All changes saved'}
          </p>
          <Button
            variant="secondary"
            icon="eye"
            disabled={blocked}
            loading={previewing}
            loadingText="Opening…"
            onClick={() => void onPreview()}
            title={dirty ? 'Saves your changes, then opens a sample PDF' : 'Opens a sample PDF'}
          >
            {dirty ? 'Save and preview' : 'Preview PDF'}
          </Button>
          <Button disabled={blocked || !dirty} loading={saving && !previewing} loadingText="Saving…" onClick={() => void onSave()}>
            Save template
          </Button>
        </div>
      </div>
    </div>
  );
}
