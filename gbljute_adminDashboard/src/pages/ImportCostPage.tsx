import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useGetImportConfigQuery,
  useUpdateImportConfigMutation,
  useUpsertDutyRateMutation,
  useDeleteDutyRateMutation,
} from '@/services/api';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import type { DutyRate } from '@/types';

export function ImportCostPage() {
  const { data } = useGetImportConfigQuery();
  const config = data?.data;
  const [updateConfig] = useUpdateImportConfigMutation();
  const [upsertDuty] = useUpsertDutyRateMutation();
  const [deleteDuty] = useDeleteDutyRateMutation();

  const [vatRate, setVatRate] = useState(21);
  const [insurance, setInsurance] = useState(0.5);
  const [handling, setHandling] = useState(150);
  const [documentation, setDocumentation] = useState(80);
  const [commission, setCommission] = useState(0);
  const [sea20, setSea20] = useState(1800);
  const [sea40, setSea40] = useState(2800);
  const [airCbm, setAirCbm] = useState(350);
  const [freeSpace, setFreeSpace] = useState(20);
  const [currency, setCurrency] = useState<'USD' | 'EUR'>('EUR');
  const [dutyForm, setDutyForm] = useState<DutyRate>({
    hsCode: '',
    dutyPercentage: 0,
    description: '',
  });

  useEffect(() => {
    if (!config) return;
    setVatRate(config.vatRate);
    setInsurance(config.insurancePercentage);
    setHandling(config.handlingFee);
    setDocumentation(config.documentationFee);
    setCommission(config.agentCommission);
    setSea20(config.seaFreightTwenty);
    setSea40(config.seaFreightForty);
    setAirCbm(config.airFreightPerCbm);
    setFreeSpace(config.freeSpacePercentage);
    setCurrency(config.defaultCurrency);
  }, [config]);

  const save = async () => {
    try {
      await updateConfig({
        vatRate,
        insurancePercentage: insurance,
        handlingFee: handling,
        documentationFee: documentation,
        agentCommission: commission,
        seaFreightTwenty: sea20,
        seaFreightForty: sea40,
        airFreightPerCbm: airCbm,
        freeSpacePercentage: freeSpace,
        defaultCurrency: currency,
      }).unwrap();
      toast.success('Import cost settings saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save import settings'));
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-page-title">Import cost configuration</h2>
        <p className="text-page-subtitle">VAT, freight, insurance, handling, and HS duty rates.</p>
      </div>

      <div className="surface-card space-y-4 p-6">
        <h3 className="font-semibold">Rates</h3>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <FormField label="VAT %"><FormInput type="number" value={vatRate} onChange={(e) => setVatRate(Number(e.target.value))} /></FormField>
          <FormField label="Insurance %"><FormInput type="number" step="0.1" value={insurance} onChange={(e) => setInsurance(Number(e.target.value))} /></FormField>
          <FormField label="Handling fee"><FormInput type="number" value={handling} onChange={(e) => setHandling(Number(e.target.value))} /></FormField>
          <FormField label="Documentation fee"><FormInput type="number" value={documentation} onChange={(e) => setDocumentation(Number(e.target.value))} /></FormField>
          <FormField label="Agent commission %"><FormInput type="number" value={commission} onChange={(e) => setCommission(Number(e.target.value))} /></FormField>
          <FormField label="Sea freight 20ft"><FormInput type="number" value={sea20} onChange={(e) => setSea20(Number(e.target.value))} /></FormField>
          <FormField label="Sea freight 40ft"><FormInput type="number" value={sea40} onChange={(e) => setSea40(Number(e.target.value))} /></FormField>
          <FormField label="Air freight / CBM"><FormInput type="number" value={airCbm} onChange={(e) => setAirCbm(Number(e.target.value))} /></FormField>
          <FormField label="Free space %"><FormInput type="number" value={freeSpace} onChange={(e) => setFreeSpace(Number(e.target.value))} /></FormField>
          <FormField label="Currency">
            <select className="form-input w-full rounded-lg border border-slate-200 px-3 py-2" value={currency} onChange={(e) => setCurrency(e.target.value as 'USD' | 'EUR')}>
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
            </select>
          </FormField>
        </div>
        <button type="button" className="btn-primary" onClick={() => void save()}>Save import rates</button>
      </div>

      <div className="surface-card space-y-4 p-6">
        <h3 className="font-semibold">HS duty rates</h3>
        <div className="grid gap-3 sm:grid-cols-4">
          <FormField label="HS code"><FormInput value={dutyForm.hsCode} onChange={(e) => setDutyForm({ ...dutyForm, hsCode: e.target.value })} /></FormField>
          <FormField label="Duty %"><FormInput type="number" value={dutyForm.dutyPercentage} onChange={(e) => setDutyForm({ ...dutyForm, dutyPercentage: Number(e.target.value) })} /></FormField>
          <FormField label="Description"><FormInput value={dutyForm.description ?? ''} onChange={(e) => setDutyForm({ ...dutyForm, description: e.target.value })} /></FormField>
          <div className="flex items-end">
            <button
              type="button"
              className="btn-secondary"
              onClick={async () => {
                try {
                  await upsertDuty(dutyForm).unwrap();
                  toast.success('Duty rate saved');
                  setDutyForm({ hsCode: '', dutyPercentage: 0, description: '' });
                } catch (error) {
                  toast.error(getErrorMessage(error, 'Could not save duty'));
                }
              }}
            >
              Add / update
            </button>
          </div>
        </div>
        <ul className="divide-y divide-slate-100 text-sm">
          {(config?.customsDutyRates ?? []).map((rate) => (
            <li key={rate.hsCode} className="flex items-center justify-between py-2">
              <span>
                <strong>{rate.hsCode}</strong> · {rate.dutyPercentage}% · {rate.description}
              </span>
              <button
                type="button"
                className="text-red-600"
                onClick={async () => {
                  await deleteDuty(rate.hsCode).unwrap();
                  toast.success('Removed');
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
