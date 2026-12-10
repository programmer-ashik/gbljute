import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useAppSelector } from '@/store';
import {
  useGetAppSettingsQuery,
  useUpdateBusinessModeMutation,
  useUpdateContainerSettingsMutation,
  useUpdateQuotationSettingsMutation,
  useUpdateEmailConfigMutation,
  useUpdateFxRatesMutation,
} from '@/services/api';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';

export function SettingsPage() {
  const user = useAppSelector((state) => state.auth.user);
  const { data } = useGetAppSettingsQuery();
  const settings = data?.data;
  const [updateBusiness] = useUpdateBusinessModeMutation();
  const [updateContainer] = useUpdateContainerSettingsMutation();
  const [updateQuotation] = useUpdateQuotationSettingsMutation();
  const [updateEmail] = useUpdateEmailConfigMutation();
  const [updateFxRates] = useUpdateFxRatesMutation();

  const [b2b, setB2b] = useState(true);
  const [b2c, setB2c] = useState(true);
  const [twenty, setTwenty] = useState({ length: 589, width: 235, height: 239 });
  const [forty, setForty] = useState({ length: 1203, width: 235, height: 239 });
  const [freeSpace, setFreeSpace] = useState(20);
  const [prefix, setPrefix] = useState('QT');
  const [autoGenerate, setAutoGenerate] = useState(true);
  const [validDays, setValidDays] = useState(30);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [usdtToEur, setUsdtToEur] = useState(0.92);
  const [usdPerEur, setUsdPerEur] = useState(1.08);
  const [gbpPerEur, setGbpPerEur] = useState(0.86);
  const [usdtWallet, setUsdtWallet] = useState('');

  useEffect(() => {
    if (!settings) return;
    setB2b(settings.businessMode.b2b);
    setB2c(settings.businessMode.b2c);
    setTwenty(settings.container.twentyFoot);
    setForty(settings.container.fortyFoot);
    setFreeSpace(settings.container.freeSpacePct);
    setPrefix(settings.quotation.prefix);
    setAutoGenerate(settings.quotation.autoGenerate);
    setValidDays(settings.quotation.validDays);
    setEmailSubject(settings.emailConfig?.quotationSubject ?? '');
    setEmailBody(settings.emailConfig?.quotationTemplate ?? '');
    setAdminEmail(settings.emailConfig?.adminEmail ?? '');
    setUsdtToEur(settings.fxRates?.usdtToEur ?? 0.92);
    setUsdPerEur(settings.fxRates?.usdPerEur ?? 1.08);
    setGbpPerEur(settings.fxRates?.gbpPerEur ?? 0.86);
    setUsdtWallet(settings.fxRates?.usdtWalletAddress ?? '');
  }, [settings]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Settings</h2>
        <p className="text-sm text-slate-500">Account, B2B/B2C, containers, and quotations</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-semibold text-slate-900">Profile</h3>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-slate-500">Name</dt>
            <dd className="font-medium text-slate-900">{user?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Email</dt>
            <dd className="font-medium text-slate-900">{user?.email ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Role</dt>
            <dd className="font-medium capitalize text-slate-900">
              {user?.role.replace('_', ' ') ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Language</dt>
            <dd className="font-medium uppercase text-slate-900">
              {user?.preferredLanguage ?? '—'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold">Business mode</h3>
        <p className="text-sm text-slate-500">
          B2C lets shoppers choose EUR, USD, or GBP. B2B-only checkout is locked to USDT using the
          conversion rate below. Keep both on for shop (fiat) plus wholesale (USDT quotes/orders).
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={b2b} onChange={(event) => setB2b(event.target.checked)} />
          B2B quotations
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={b2c} onChange={(event) => setB2c(event.target.checked)} />
          B2C direct purchase
        </label>
        <button
          type="button"
          className="btn-primary"
          onClick={async () => {
            try {
              await updateBusiness({ b2b, b2c }).unwrap();
              toast.success('Business mode saved');
            } catch (error) {
              toast.error(getErrorMessage(error, 'Could not save business mode'));
            }
          }}
        >
          Save business mode
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold">USDT / EUR conversion</h3>
        <p className="text-sm text-slate-500">
          Catalog prices are stored in EUR. Update the live USDT rate so B2B totals match the
          market. 1 USDT = this many EUR.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="1 USDT = EUR">
            <FormInput
              type="number"
              min={0.0001}
              step="0.0001"
              value={usdtToEur}
              onChange={(event) => setUsdtToEur(Number(event.target.value))}
            />
          </FormField>
          <FormField label="1 EUR = USD">
            <FormInput
              type="number"
              min={0.0001}
              step="0.0001"
              value={usdPerEur}
              onChange={(event) => setUsdPerEur(Number(event.target.value))}
            />
          </FormField>
          <FormField label="1 EUR = GBP">
            <FormInput
              type="number"
              min={0.0001}
              step="0.0001"
              value={gbpPerEur}
              onChange={(event) => setGbpPerEur(Number(event.target.value))}
            />
          </FormField>
        </div>
        <FormField label="USDT wallet address (shown at B2B checkout)">
          <FormInput
            value={usdtWallet}
            placeholder="TRC20 / ERC20 address"
            onChange={(event) => setUsdtWallet(event.target.value)}
          />
        </FormField>
        <p className="text-sm text-slate-600">
          Preview: €100.00 ={' '}
          <span className="font-semibold">
            {usdtToEur > 0 ? (100 / usdtToEur).toFixed(2) : '—'} USDT
          </span>
          {' · '}
          100 USDT ={' '}
          <span className="font-semibold">{(100 * usdtToEur).toFixed(2)} EUR</span>
        </p>
        {settings?.fxRates?.updatedAt ? (
          <p className="text-xs text-slate-400">
            Last updated {new Date(settings.fxRates.updatedAt).toLocaleString()}
          </p>
        ) : null}
        <button
          type="button"
          className="btn-primary"
          onClick={async () => {
            try {
              await updateFxRates({
                usdtToEur,
                usdPerEur,
                gbpPerEur,
                usdtWalletAddress: usdtWallet,
              }).unwrap();
              toast.success('Conversion rates saved');
            } catch (error) {
              toast.error(getErrorMessage(error, 'Could not save conversion rates'));
            }
          }}
        >
          Save conversion rates
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold">Container (cm)</h3>
        <p className="text-sm text-slate-500">Available CBM uses {freeSpace}% free space.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="20ft L"><FormInput type="number" value={twenty.length} onChange={(e) => setTwenty({ ...twenty, length: Number(e.target.value) })} /></FormField>
          <FormField label="20ft W"><FormInput type="number" value={twenty.width} onChange={(e) => setTwenty({ ...twenty, width: Number(e.target.value) })} /></FormField>
          <FormField label="20ft H"><FormInput type="number" value={twenty.height} onChange={(e) => setTwenty({ ...twenty, height: Number(e.target.value) })} /></FormField>
          <FormField label="40ft L"><FormInput type="number" value={forty.length} onChange={(e) => setForty({ ...forty, length: Number(e.target.value) })} /></FormField>
          <FormField label="40ft W"><FormInput type="number" value={forty.width} onChange={(e) => setForty({ ...forty, width: Number(e.target.value) })} /></FormField>
          <FormField label="40ft H"><FormInput type="number" value={forty.height} onChange={(e) => setForty({ ...forty, height: Number(e.target.value) })} /></FormField>
          <FormField label="Free space %">
            <FormInput type="number" min={0} max={90} value={freeSpace} onChange={(e) => setFreeSpace(Number(e.target.value))} />
          </FormField>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={async () => {
            try {
              await updateContainer({ twentyFoot: twenty, fortyFoot: forty, freeSpacePct: freeSpace }).unwrap();
              toast.success('Container settings saved');
            } catch (error) {
              toast.error(getErrorMessage(error, 'Could not save containers'));
            }
          }}
        >
          Save containers
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold">Quotation numbering</h3>
        <p className="text-sm text-slate-500">
          Letterhead, logo, and company address are edited under{' '}
          <a href="/quotations/template" className="underline">
            Quote PDF template
          </a>
          .
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Prefix"><FormInput value={prefix} onChange={(e) => setPrefix(e.target.value)} /></FormField>
          <FormField label="Valid days">
            <FormInput type="number" min={1} value={validDays} onChange={(e) => setValidDays(Number(e.target.value))} />
          </FormField>
          <label className="flex items-end gap-2 pb-2 text-sm">
            <input type="checkbox" checked={autoGenerate} onChange={(e) => setAutoGenerate(e.target.checked)} />
            Auto-generate numbers
          </label>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={async () => {
            try {
              await updateQuotation({ prefix, autoGenerate, validDays }).unwrap();
              toast.success('Quotation settings saved');
            } catch (error) {
              toast.error(getErrorMessage(error, 'Could not save quotation settings'));
            }
          }}
        >
          Save quotation settings
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold">Email settings</h3>
        <FormField label="Quotation subject">
          <FormInput value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} />
        </FormField>
        <FormField label="Quotation body template">
          <FormInput value={emailBody} onChange={(e) => setEmailBody(e.target.value)} />
        </FormField>
        <FormField label="Admin notification email">
          <FormInput type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
        </FormField>
        <button
          type="button"
          className="btn-primary"
          onClick={async () => {
            try {
              await updateEmail({
                quotationSubject: emailSubject,
                quotationTemplate: emailBody,
                adminEmail,
              }).unwrap();
              toast.success('Email settings saved');
            } catch (error) {
              toast.error(getErrorMessage(error, 'Could not save email settings'));
            }
          }}
        >
          Save email settings
        </button>
      </div>
    </div>
  );
}
