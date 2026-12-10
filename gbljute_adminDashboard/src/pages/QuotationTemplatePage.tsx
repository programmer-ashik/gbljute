import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useGetAppSettingsQuery,
  useUpdateQuotationPdfTemplateMutation,
} from '@/services/api';
import { ImageField } from '@/components/media/ImageField';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { API_BASE_URL } from '@/utils/constants';
import { getAccessToken } from '@/utils/storage';
import { getErrorMessage } from '@/utils';
import type { AppSettings } from '@/types';

type Template = NonNullable<AppSettings['quotationPdfTemplate']>;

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

export function QuotationTemplatePage() {
  const { data } = useGetAppSettingsQuery();
  const [save, { isLoading }] = useUpdateQuotationPdfTemplateMutation();
  const [form, setForm] = useState<Template>(empty);
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => {
    if (data?.data.quotationPdfTemplate) {
      setForm({ ...empty, ...data.data.quotationPdfTemplate });
    }
  }, [data]);

  const set = <K extends keyof Template>(key: K, value: Template[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const onSave = async () => {
    try {
      await save(form).unwrap();
      toast.success('Quotation template saved. New PDFs will use this letterhead.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save template'));
    }
  };

  const onPreview = async () => {
    setPreviewing(true);
    try {
      await save(form).unwrap();
      const token = getAccessToken();
      const response = await fetch(`${API_BASE_URL}/settings/quotation-template/preview`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) throw new Error('preview');
      const blob = await response.blob();
      window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not preview PDF'));
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Quotation PDF template</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          Company letterhead for every quotation PDF: logo, address, commercial terms, and bank
          details. Product lines always print as a table with title, image, materials, size, unit,
          carton packing, CBM, FOB set price, 40&apos; HQ capacity, and comments.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold">Company letterhead</h3>
        <div className="flex flex-wrap items-start gap-6">
          <div className="w-full max-w-md">
            <ImageField
              label="Company logo"
              url={form.logoUrl}
              onChange={(logoUrl) => set('logoUrl', logoUrl)}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Company name" required>
            <FormInput value={form.companyName} onChange={(e) => set('companyName', e.target.value)} />
          </FormField>
          <FormField label="Document title">
            <FormInput value={form.documentTitle} onChange={(e) => set('documentTitle', e.target.value)} />
          </FormField>
          <FormField label="Phone">
            <FormInput value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          </FormField>
          <FormField label="Email">
            <FormInput type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </FormField>
          <FormField label="Website">
            <FormInput value={form.website} onChange={(e) => set('website', e.target.value)} />
          </FormField>
          <FormField label="VAT / Tax ID">
            <FormInput value={form.taxId} onChange={(e) => set('taxId', e.target.value)} />
          </FormField>
        </div>
        <FormField label="Company address">
          <FormTextarea
            rows={3}
            value={form.address}
            onChange={(e) => set('address', e.target.value)}
            placeholder="Street, city, country"
          />
        </FormField>
        <FormField label="Accent color">
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={form.accentColor || '#3d5a45'}
              onChange={(e) => set('accentColor', e.target.value)}
              className="h-10 w-14 cursor-pointer rounded border border-slate-200"
            />
            <FormInput value={form.accentColor} onChange={(e) => set('accentColor', e.target.value)} />
          </div>
        </FormField>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold">Commercial terms on the PDF</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Incoterms">
            <FormInput value={form.incoterms} onChange={(e) => set('incoterms', e.target.value)} />
          </FormField>
          <FormField label="Price note">
            <FormInput value={form.currencyNote} onChange={(e) => set('currencyNote', e.target.value)} />
          </FormField>
          <FormField label="Payment terms">
            <FormInput value={form.paymentTerms} onChange={(e) => set('paymentTerms', e.target.value)} />
          </FormField>
          <FormField label="Lead time">
            <FormInput value={form.leadTime} onChange={(e) => set('leadTime', e.target.value)} />
          </FormField>
          <FormField label="Prepared by">
            <FormInput value={form.preparedBy} onChange={(e) => set('preparedBy', e.target.value)} />
          </FormField>
          <FormField label="Footer note">
            <FormInput value={form.footerNote} onChange={(e) => set('footerNote', e.target.value)} />
          </FormField>
        </div>
        <FormField label="Terms & conditions">
          <FormTextarea rows={4} value={form.terms} onChange={(e) => set('terms', e.target.value)} />
        </FormField>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Bank details</h3>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.showBankDetails}
              onChange={(e) => set('showBankDetails', e.target.checked)}
            />
            Show on PDF
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Bank name">
            <FormInput value={form.bankName} onChange={(e) => set('bankName', e.target.value)} />
          </FormField>
          <FormField label="Account number">
            <FormInput value={form.bankAccount} onChange={(e) => set('bankAccount', e.target.value)} />
          </FormField>
          <FormField label="IBAN">
            <FormInput value={form.bankIban} onChange={(e) => set('bankIban', e.target.value)} />
          </FormField>
          <FormField label="SWIFT / BIC">
            <FormInput value={form.bankSwift} onChange={(e) => set('bankSwift', e.target.value)} />
          </FormField>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-secondary" disabled={isLoading || previewing} onClick={() => void onPreview()}>
          {previewing ? 'Opening…' : 'Preview PDF'}
        </button>
        <button type="button" className="btn-primary" disabled={isLoading} onClick={() => void onSave()}>
          Save template
        </button>
      </div>
    </div>
  );
}
