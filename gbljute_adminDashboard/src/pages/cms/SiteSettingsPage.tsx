import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  IconButton,
  SkeletonText,
  TabPanel,
  Tabs,
} from '@/components/ui';
import { getErrorMessage } from '@/utils';
import { useGetSiteSettingsQuery, useUpdateSiteSettingsMutation } from '@/services/api';
import type { SiteAddress, SiteEmail, SitePhone } from '@/types/cms.types';
import { BilingualInput, CmsPageHeader, ImageField } from './cmsForm';
import { emptyText } from './cmsUtils';
import { EditOnly } from '@/components/auth/ReadOnly';

const LANGUAGE_OPTIONS = [
  { code: 'en' as const, label: 'English', native: 'English', required: true },
  { code: 'es' as const, label: 'Spanish', native: 'Español', required: false },
  { code: 'nl' as const, label: 'Dutch', native: 'Nederlands', required: false },
  { code: 'de' as const, label: 'German', native: 'Deutsch', required: false },
  { code: 'ar' as const, label: 'Arabic', native: 'العربية', required: false },
];

type ActiveLanguage = (typeof LANGUAGE_OPTIONS)[number]['code'];
const ALL_LANGUAGES: ActiveLanguage[] = ['en', 'es', 'nl', 'de', 'ar'];

/** Links shown on the public site must be phone, WhatsApp or web links, never script URLs. */
const SAFE_CONTACT_LINK = /^(tel:|mailto:|https?:\/\/)/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SiteSettingsPage() {
  const { data, isLoading, isError, refetch } = useGetSiteSettingsQuery();
  const [updateSettings, { isLoading: saving }] = useUpdateSiteSettingsMutation();
  const settings = data?.data;
  const [logoUrl, setLogoUrl] = useState('');
  const [logoAlt, setLogoAlt] = useState(emptyText());
  const [activeLanguages, setActiveLanguages] = useState<ActiveLanguage[]>(ALL_LANGUAGES);
  const [phones, setPhones] = useState<SitePhone[]>([]);
  const [emails, setEmails] = useState<SiteEmail[]>([]);
  const [addresses, setAddresses] = useState<SiteAddress[]>([]);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [tab, setTab] = useState<'brand' | 'phones' | 'emails' | 'addresses'>('brand');

  const snapshot = useMemo(
    () => JSON.stringify({ logoUrl, logoAlt, activeLanguages, phones, emails, addresses }),
    [logoUrl, logoAlt, activeLanguages, phones, emails, addresses],
  );

  useEffect(() => {
    if (!settings) return;
    const langs = (settings.activeLanguages?.length ? settings.activeLanguages : ALL_LANGUAGES) as ActiveLanguage[];
    const next = {
      logoUrl: settings.logoUrl || '',
      logoAlt: settings.logoAlt || emptyText(),
      activeLanguages: langs.includes('en') ? langs : (['en', ...langs] as ActiveLanguage[]),
      phones: settings.contact?.phones ?? [],
      emails: settings.contact?.emails ?? [],
      addresses: settings.contact?.addresses ?? [],
    };
    setLogoUrl(next.logoUrl);
    setLogoAlt(next.logoAlt);
    setActiveLanguages(next.activeLanguages);
    setPhones(next.phones);
    setEmails(next.emails);
    setAddresses(next.addresses);
    setSavedSnapshot(JSON.stringify(next));
  }, [settings]);

  const dirty = Boolean(settings) && snapshot !== savedSnapshot;
  const badPhoneLinks = phones.filter((p) => p.href && !SAFE_CONTACT_LINK.test(p.href.trim())).length;
  const badEmails = emails.filter((e) => e.address && !EMAIL.test(e.address.trim())).length;
  const invalid = badPhoneLinks > 0 || badEmails > 0;

  const toggleLanguage = (code: ActiveLanguage) => {
    if (code === 'en') return;
    setActiveLanguages((current) =>
      current.includes(code) ? current.filter((item) => item !== code) : [...current, code],
    );
  };

  const onSave = async () => {
    if (invalid) {
      toast.error('Fix the highlighted contact details first');
      return;
    }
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
      setSavedSnapshot(snapshot);
      toast.success('Site settings saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save settings'));
    }
  };

  const header = (
    <CmsPageHeader
      title="Logo & contact"
      hint="The storefront logo, the languages in the language switcher, and the contact details shown on the website."
      action={
        <Button
          disabled={!settings || saving || !dirty}
          loading={saving}
          loadingText="Saving…"
          onClick={() => void onSave()}
        >
          {dirty || !settings ? 'Save changes' : 'Saved'}
        </Button>
      }
    />
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        {header}
        <Card><CardBody><SkeletonText lines={8} /></CardBody></Card>
      </div>
    );
  }

  if (isError || !settings) {
    return (
      <div className="space-y-6">
        {header}
        <Alert
          tone="danger"
          title="Could not load the site settings"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        >
          Editing is turned off until the saved settings load, so nothing is overwritten.
        </Alert>
      </div>
    );
  }

  const updateRow = <T,>(setter: (fn: (rows: T[]) => T[]) => void, index: number, patch: Partial<T>) =>
    setter((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <div className="space-y-6">
      {header}

      <Tabs
        label="Site settings sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'brand', label: 'Logo & languages' },
          { id: 'phones', label: 'Phone numbers', count: phones.length, error: badPhoneLinks > 0 },
          { id: 'emails', label: 'Email addresses', count: emails.length, error: badEmails > 0 },
          { id: 'addresses', label: 'Addresses', count: addresses.length },
        ]}
      />

      <TabPanel id="brand" active={tab === 'brand'} className="space-y-6">
      <Card>
        <CardHeader
          headingLevel={2}
          title="Storefront languages"
          description="Only the languages switched on here appear in the website's language menu. English is always on."
        />
        <CardBody>
          <fieldset>
            <legend className="sr-only">Active storefront languages</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {LANGUAGE_OPTIONS.map((option) => {
                const checked = activeLanguages.includes(option.code);
                return (
                  <label
                    key={option.code}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                      checked ? 'border-primary-300 bg-primary-50' : 'border-border-default hover:border-primary-200'
                    } ${option.required ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={option.required}
                      onChange={() => toggleLanguage(option.code)}
                      className="h-4 w-4"
                    />
                    <span className="min-w-0">
                      <span className="block font-medium text-heading">{option.label}</span>
                      <span className="block text-xs text-muted-text" lang={option.code}>
                        {option.required ? 'Always on' : option.native}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </CardBody>
      </Card>

      <Card>
        <CardHeader headingLevel={2} title="Logo" description="Shown in the website header." />
        <CardBody className="grid gap-5 lg:grid-cols-2">
          <ImageField label="Storefront logo" guide="siteLogo" url={logoUrl} onChange={setLogoUrl} />
          <BilingualInput
            label="Logo alt text"
            value={logoAlt}
            onChange={setLogoAlt}
            hint="Read out by screen readers, e.g. “GBL Jute”."
          />
        </CardBody>
      </Card>
      </TabPanel>

      <TabPanel id="phones" active={tab === 'phones'}>
      <RepeatCard
        title="Phone numbers"
        description="Shown under “Call us”."
        addLabel="Add phone"
        onAdd={() => setPhones((items) => [...items, { label: emptyText(), number: '', href: '' }])}
        emptyText="No phone numbers yet."
      >
        {phones.map((item, index) => {
          const badLink = Boolean(item.href) && !SAFE_CONTACT_LINK.test((item.href ?? '').trim());
          return (
            <RepeatRow key={`phone-${index}`} label={`Phone ${index + 1}`} onRemove={() => setPhones((items) => items.filter((_, i) => i !== index))}>
              <BilingualInput label="Label" value={item.label} onChange={(label) => updateRow(setPhones, index, { label })} hint="e.g. Sales, WhatsApp" />
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Number" htmlFor={`phone-number-${index}`}>
                  <FormInput
                    id={`phone-number-${index}`}
                    type="tel"
                    value={item.number}
                    onChange={(event) => updateRow(setPhones, index, { number: event.target.value })}
                  />
                </FormField>
                <FormField
                  label="Link"
                  htmlFor={`phone-href-${index}`}
                  hint="tel:+… or a WhatsApp link (https://wa.me/…)"
                  error={badLink ? 'Use a link starting with tel: or https://' : undefined}
                >
                  <FormInput
                    id={`phone-href-${index}`}
                    value={item.href ?? ''}
                    aria-invalid={badLink || undefined}
                    onChange={(event) => updateRow(setPhones, index, { href: event.target.value })}
                  />
                </FormField>
              </div>
            </RepeatRow>
          );
        })}
      </RepeatCard>
      </TabPanel>

      <TabPanel id="emails" active={tab === 'emails'}>
      <RepeatCard
        title="Email addresses"
        description="Shown under “Email”."
        addLabel="Add email"
        onAdd={() => setEmails((items) => [...items, { label: emptyText(), address: '' }])}
        emptyText="No email addresses yet."
      >
        {emails.map((item, index) => {
          const badEmail = Boolean(item.address) && !EMAIL.test(item.address.trim());
          return (
            <RepeatRow key={`email-${index}`} label={`Email ${index + 1}`} onRemove={() => setEmails((items) => items.filter((_, i) => i !== index))}>
              <div className="grid gap-3 sm:grid-cols-2">
                <BilingualInput label="Label" value={item.label} onChange={(label) => updateRow(setEmails, index, { label })} hint="e.g. Sales enquiries" />
                <FormField label="Address" htmlFor={`email-address-${index}`} error={badEmail ? 'Enter a valid email address' : undefined}>
                  <FormInput
                    id={`email-address-${index}`}
                    type="email"
                    value={item.address}
                    aria-invalid={badEmail || undefined}
                    onChange={(event) => updateRow(setEmails, index, { address: event.target.value })}
                  />
                </FormField>
              </div>
            </RepeatRow>
          );
        })}
      </RepeatCard>
      </TabPanel>

      <TabPanel id="addresses" active={tab === 'addresses'}>
      <RepeatCard
        title="Addresses"
        description="Shown under “Visit us”."
        addLabel="Add address"
        onAdd={() => setAddresses((items) => [...items, { title: emptyText(), lines: emptyText() }])}
        emptyText="No addresses yet."
      >
        {addresses.map((item, index) => (
          <RepeatRow key={`address-${index}`} label={`Address ${index + 1}`} onRemove={() => setAddresses((items) => items.filter((_, i) => i !== index))}>
            <BilingualInput label="Title" value={item.title} onChange={(title) => updateRow(setAddresses, index, { title })} hint="e.g. Head office, Factory" />
            <BilingualInput label="Address" textarea value={item.lines} onChange={(lines) => updateRow(setAddresses, index, { lines })} />
          </RepeatRow>
        ))}
      </RepeatCard>
      </TabPanel>

      {dirty && (
        <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-end gap-3 rounded-xl border border-border-default bg-surface-card/95 px-5 py-3 shadow-popover backdrop-blur">
          <span className="mr-auto text-sm text-secondary-text" aria-live="polite">
            {invalid ? 'Fix the highlighted fields before saving' : 'Unsaved changes'}
          </span>
          <EditOnly>
          <Button disabled={saving || invalid} loading={saving} loadingText="Saving…" onClick={() => void onSave()}>
            Save changes
          </Button>
          </EditOnly>
        </div>
      )}
    </div>
  );
}

function RepeatCard({
  title,
  description,
  addLabel,
  onAdd,
  emptyText: emptyLabel,
  children,
}: {
  title: string;
  description: string;
  addLabel: string;
  onAdd: () => void;
  emptyText: string;
  children: ReactNode[];
}) {
  return (
    <Card>
      <CardHeader
        headingLevel={2}
        title={title}
        description={description}
        actions={<Button size="sm" variant="secondary" icon="plus" onClick={onAdd}>{addLabel}</Button>}
      />
      <CardBody>
        {children.length === 0 ? (
          <EmptyState compact title={emptyLabel} />
        ) : (
          <div className="space-y-4">{children}</div>
        )}
      </CardBody>
    </Card>
  );
}

function RepeatRow({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-border-default bg-muted/40 p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-eyebrow">{label}</span>
        <IconButton icon="trash" label={`Remove ${label.toLowerCase()}`} variant="ghost" size="sm" onClick={onRemove} />
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
