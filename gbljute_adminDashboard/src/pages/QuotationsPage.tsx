import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCreateQuotationMutation,
  useGetProductsQuery,
  useGetQuotationsQuery,
  useSendQuotationMutation,
  useUpdateQuotationStatusMutation,
} from '@/services/api';
import { API_BASE_URL } from '@/utils/constants';
import { getAccessToken } from '@/utils/storage';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import type { QuotationStatus } from '@/types';

const STATUSES: QuotationStatus[] = ['draft', 'pending', 'reviewed', 'sent', 'approved', 'rejected'];

export function QuotationsPage() {
  const [status, setStatus] = useState<string>('');
  const [search, setSearch] = useState('');
  const { data, isLoading } = useGetQuotationsQuery({
    page: 1,
    limit: 50,
    status: status || undefined,
    search: search || undefined,
  });
  const { data: productsData } = useGetProductsQuery({ page: 1, limit: 100, includeInactive: false });
  const [createQuotation, { isLoading: creating }] = useCreateQuotationMutation();
  const [updateStatus] = useUpdateQuotationStatusMutation();
  const [sendQuotation, { isLoading: sending }] = useSendQuotationMutation();

  const [client, setClient] = useState({ name: '', email: '', phone: '', company: '' });
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(50);
  const [unitType, setUnitType] = useState<'piece' | 'set' | 'dozen'>('piece');
  const [unitPrice, setUnitPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<
    Array<{ product: string; name: string; itemCode?: string; quantity: number; unitType: string; unitPrice?: number }>
  >([]);

  const quotations = data?.data.data ?? [];
  const products = productsData?.data.data ?? [];
  const selected = products.find((item) => item._id === productId);

  const previewTotal = useMemo(
    () =>
      lines.reduce((sum, line) => {
        const product = products.find((item) => item._id === line.product);
        const price = line.unitPrice ?? product?.basePrice ?? 0;
        return sum + price * line.quantity;
      }, 0),
    [lines, products],
  );

  const addLine = () => {
    if (!productId || !selected) return;
    setLines((current) => [
      ...current,
      {
        product: productId,
        name: selected.name,
        itemCode: selected.itemCode || selected.sku,
        quantity,
        unitType,
        unitPrice: unitPrice ? Number(unitPrice) : undefined,
      },
    ]);
    setProductId('');
    setUnitPrice('');
  };

  const onCreate = async () => {
    if (!client.name || !client.email || lines.length === 0) {
      toast.error('Client and at least one product are required');
      return;
    }
    try {
      await createQuotation({
        client,
        items: lines.map((line) => ({
          product: line.product,
          quantity: line.quantity,
          unitType: line.unitType,
          unitPrice: line.unitPrice,
        })),
        notes,
        status: 'draft',
      }).unwrap();
      toast.success('Quotation created');
      setLines([]);
      setNotes('');
      setClient({ name: '', email: '', phone: '', company: '' });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not create quotation'));
    }
  };

  const downloadPdf = async (id: string, number: string, preview = false) => {
    const token = getAccessToken();
    const response = await fetch(`${API_BASE_URL}/quotations/${id}/pdf${preview ? '?inline=1' : ''}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!response.ok) {
      toast.error('Could not download PDF');
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    if (preview) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = `${number}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const previewDraft = async () => {
    if (!client.name || !client.email || lines.length === 0) {
      toast.error('Client and at least one product are required');
      return;
    }
    const token = getAccessToken();
    const response = await fetch(`${API_BASE_URL}/quotations/preview`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        client,
        items: lines.map((line) => ({
          product: line.product,
          quantity: line.quantity,
          unitType: line.unitType,
          unitPrice: line.unitPrice,
        })),
        notes,
      }),
    });
    if (!response.ok) {
      toast.error('Could not preview PDF');
      return;
    }
    const blob = await response.blob();
    window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-page-title">Quotations</h2>
        <p className="text-page-subtitle">Review requests, adjust pricing, generate PDF, and email clients.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <FormInput
          placeholder="Search number, client, email"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          {STATUSES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <div className="surface-card overflow-x-auto">
        {isLoading ? (
          <p className="p-6 text-sm text-slate-500">Loading…</p>
        ) : (
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-3">Number</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">CBM</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {quotations.map((quotation) => (
                <tr key={quotation._id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium">{quotation.quotationNumber}</td>
                  <td className="px-4 py-3">
                    {quotation.client.company || quotation.client.name}
                    <div className="text-xs text-slate-500">{quotation.client.email}</div>
                  </td>
                  <td className="px-4 py-3">€{quotation.total.toFixed(2)}</td>
                  <td className="px-4 py-3">{quotation.totalCbm.toFixed(4)}</td>
                  <td className="px-4 py-3">
                    <select
                      className="rounded border border-slate-200 px-2 py-1"
                      value={quotation.status}
                      onChange={async (event) => {
                        await updateStatus({ id: quotation._id, status: event.target.value }).unwrap();
                        toast.success('Status updated');
                      }}
                    >
                      {STATUSES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => void downloadPdf(quotation._id, quotation.quotationNumber, true)}
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => void downloadPdf(quotation._id, quotation.quotationNumber)}
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={sending}
                        onClick={async () => {
                          await sendQuotation({ id: quotation._id }).unwrap();
                          toast.success('Quotation emailed');
                        }}
                      >
                        Send
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="surface-card space-y-4 p-6">
        <h3 className="font-semibold">Create quotation</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Client name" required>
            <FormInput value={client.name} onChange={(event) => setClient({ ...client, name: event.target.value })} />
          </FormField>
          <FormField label="Email" required>
            <FormInput
              type="email"
              value={client.email}
              onChange={(event) => setClient({ ...client, email: event.target.value })}
            />
          </FormField>
          <FormField label="Phone">
            <FormInput value={client.phone} onChange={(event) => setClient({ ...client, phone: event.target.value })} />
          </FormField>
          <FormField label="Company">
            <FormInput
              value={client.company}
              onChange={(event) => setClient({ ...client, company: event.target.value })}
            />
          </FormField>
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          <select
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
          >
            <option value="">Select product</option>
            {products.map((product) => (
              <option key={product._id} value={product._id}>
                {product.itemCode ? `${product.itemCode} · ` : ''}
                {product.name}
              </option>
            ))}
          </select>
          <FormInput
            type="number"
            min={1}
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
          />
          <select
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            value={unitType}
            onChange={(event) => setUnitType(event.target.value as typeof unitType)}
          >
            <option value="piece">Piece</option>
            <option value="set">Set</option>
            <option value="dozen">Dozen</option>
          </select>
          <FormInput
            placeholder="Custom €"
            value={unitPrice}
            onChange={(event) => setUnitPrice(event.target.value)}
          />
        </div>
        <button type="button" className="btn-secondary" onClick={addLine}>
          Add product
        </button>
        <ul className="space-y-2 text-sm">
          {lines.map((line, index) => (
            <li key={`${line.product}-${index}`} className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 flex-1">
                {line.itemCode ? `${line.itemCode} · ` : ''}
                {line.name}
              </span>
              <input
                type="number"
                min={1}
                className="w-20 rounded border border-slate-200 px-2 py-1"
                value={line.quantity}
                onChange={(event) =>
                  setLines((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, quantity: Number(event.target.value) } : item,
                    ),
                  )
                }
              />
              <span className="text-slate-500">{line.unitType}</span>
              <button type="button" className="text-red-600" onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
        <p className="text-sm font-medium">Estimated total €{previewTotal.toFixed(2)}</p>
        <FormField label="Notes">
          <FormTextarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </FormField>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-secondary" disabled={creating} onClick={() => void previewDraft()}>
            Preview PDF
          </button>
          <button type="button" className="btn-primary" disabled={creating} onClick={() => void onCreate()}>
            Save quotation
          </button>
        </div>
      </div>
    </div>
  );
}
