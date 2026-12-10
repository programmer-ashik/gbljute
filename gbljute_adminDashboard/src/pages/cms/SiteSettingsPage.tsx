import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import { useGetSiteSettingsQuery, useUpdateSiteSettingsMutation } from '@/services/api';
import type { SiteAddress, SiteEmail, SitePhone } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField, emptyText } from './cmsForm';

const LANGUAGE_OPTIONS = [
  { code: 'en' as const, label: 'English', required: true },
  { code: 'es' as const, label: 'Español (Spanish)', required: false },
  { code: 'nl' as const, label: 'Nederlands (Dutch)', required: false },
  { code: 'de' as const, label: 'Deutsch (German)', required: false },
  { code: 'ar' as const, label: 'العربية (Arabic)', required: false },
];

type ActiveLanguage = (typeof LANGUAGE_OPTIONS)[number]['code'];

export function SiteSettingsPage() {
  const { data, isLoading } = useGetSiteSettingsQuery();
  const [updateSettings, { isLoading: saving }] = useUpdateSiteSettingsMutation();
  const settings = data?.data;
  const [logoUrl, setLogoUrl] = useState('');
  const [logoAlt, setLogoAlt] = useState(emptyText());
  const [activeLanguages, setActiveLanguages] = useState<ActiveLanguage[]>([
    'en',
    'es',
    'nl',
    'de',
    'ar',
  ]);
  const [phones, setPhones] = useState<SitePhone[]>([]);
  const [emails, setEmails] = useState<SiteEmail[]>([]);
  const [addresses, setAddresses] = useState<SiteAddress[]>([]);

  useEffect(() => {
    if (!settings) return;
    setLogoUrl(settings.logoUrl || '');
    setLogoAlt(settings.logoAlt || emptyText());
    const langs = (settings.activeLanguages?.length
      ? settings.activeLanguages
      : ['en', 'es', 'nl', 'de', 'ar']) as ActiveLanguage[];
    setActiveLanguages(langs.includes('en') ? langs : ['en', ...langs]);
    setPhones(settings.contact?.phones?.length ? settings.contact.phones : []);
    setEmails(settings.contact?.emails?.length ? settings.contact.emails : []);
    setAddresses(settings.contact?.addresses?.length ? settings.contact.addresses : []);
  }, [settings]);

  const toggleLanguage = (code: ActiveLanguage) => {
    if (code === 'en') return;
    setActiveLanguages((current) =>
      current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code],
    );
  };

  const onSave = async () => {
    try {
      const languages = activeLanguages.includes('en')
        ? activeLanguages
        : (['en', ...activeLanguages] as ActiveLanguage[]);
      await updateSettings({
        logoUrl,
        logoAlt,
        activeLanguages: languages,
        contact: { phones, emails, addresses },
      }).unwrap();
      toast.success('Site settings saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save settings'));
    }
  };

  if (isLoading) return <p className="text-sm text-slate-500">Loading…</p>;

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Logo & contact"
        hint="Upload the storefront logo, choose which languages appear in the storefront switcher, and edit bilingual contact details."
        action={
          <button type="button" className="btn-primary" disabled={saving} onClick={() => void onSave()}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        }
      />

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="mb-2 text-lg font-semibold">Active storefront languages</h3>
        <p className="mb-4 text-sm text-slate-500">
          Only enabled languages appear in the frontend language dropdown. English is always
          available.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LANGUAGE_OPTIONS.map((option) => {
            const checked = activeLanguages.includes(option.code);
            return (
              <label
                key={option.code}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-3 text-sm ${
                  checked ? 'border-slate-900 bg-slate-50' : 'border-slate-200'
                } ${option.required ? 'opacity-90' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={option.required}
                  onChange={() => toggleLanguage(option.code)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>
                  <span className="font-medium text-slate-900">{option.label}</span>
                  {option.required ? (
                    <span className="mt-0.5 block text-xs text-slate-500">Always on</span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-semibold">Logo</h3>
        <ImageField label="Storefront logo" url={logoUrl} onChange={setLogoUrl} />
        <div className="mt-4">
          <BilingualInput label="Logo alt text" value={logoAlt} onChange={setLogoAlt} />
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Call us</h3>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setPhones((items) => [...items, { label: emptyText(), number: '', href: '' }])}
          >
            Add phone
          </button>
        </div>
        <div className="space-y-6">
          {phones.map((item, index) => (
            <div key={`phone-${index}`} className="space-y-3 rounded-lg border border-slate-100 p-4">
              <BilingualInput
                label="Label"
                value={item.label}
                onChange={(label) =>
                  setPhones((items) => items.map((row, i) => (i === index ? { ...row, label } : row)))
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Number">
                  <FormInput
                    value={item.number}
                    onChange={(event) =>
                      setPhones((items) =>
                        items.map((row, i) => (i === index ? { ...row, number: event.target.value } : row)),
                      )
                    }
                  />
                </FormField>
                <FormField label="Link (tel: or WhatsApp URL)">
                  <FormInput
                    value={item.href ?? ''}
                    onChange={(event) =>
                      setPhones((items) =>
                        items.map((row, i) => (i === index ? { ...row, href: event.target.value } : row)),
                      )
                    }
                  />
                </FormField>
              </div>
              <button
                type="button"
                className="text-sm text-red-600"
                onClick={() => setPhones((items) => items.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Email</h3>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setEmails((items) => [...items, { label: emptyText(), address: '' }])}
          >
            Add email
          </button>
        </div>
        <div className="space-y-6">
          {emails.map((item, index) => (
            <div key={`email-${index}`} className="space-y-3 rounded-lg border border-slate-100 p-4">
              <BilingualInput
                label="Label"
                value={item.label}
                onChange={(label) =>
                  setEmails((items) => items.map((row, i) => (i === index ? { ...row, label } : row)))
                }
              />
              <FormField label="Address">
                <FormInput
                  type="email"
                  value={item.address}
                  onChange={(event) =>
                    setEmails((items) =>
                      items.map((row, i) => (i === index ? { ...row, address: event.target.value } : row)),
                    )
                  }
                />
              </FormField>
              <button
                type="button"
                className="text-sm text-red-600"
                onClick={() => setEmails((items) => items.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Visit us</h3>
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              setAddresses((items) => [...items, { title: emptyText(), lines: emptyText() }])
            }
          >
            Add address
          </button>
        </div>
        <div className="space-y-6">
          {addresses.map((item, index) => (
            <div key={`address-${index}`} className="space-y-3 rounded-lg border border-slate-100 p-4">
              <BilingualInput
                label="Title"
                value={item.title}
                onChange={(title) =>
                  setAddresses((items) => items.map((row, i) => (i === index ? { ...row, title } : row)))
                }
              />
              <BilingualInput
                label="Address"
                textarea
                value={item.lines}
                onChange={(lines) =>
                  setAddresses((items) => items.map((row, i) => (i === index ? { ...row, lines } : row)))
                }
              />
              <button
                type="button"
                className="text-sm text-red-600"
                onClick={() => setAddresses((items) => items.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
