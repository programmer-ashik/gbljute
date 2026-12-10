'use client';

import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useAppSelector } from '@/store';
import { useGetProductsQuery } from '@/services/api';
import { API_BASE_URL } from '@/utils/constants';
import { t } from '@/i18n/dictionary';
import { getProductTitle } from '@/utils/productDisplay';

type LandedResult = {
  subtotal: number;
  shippingCost: number;
  insuranceCost: number;
  customsDuty: number;
  vatAmount: number;
  handlingFees: number;
  agentCommission: number;
  totalLandedCost: number;
  costPerUnit: number;
  currency: string;
  breakdown: Array<{ label: string; amount: number }>;
  container?: { recommendedContainer: string; availableCbm: number; freeSpace: number };
};

export function ImportCalculatorPage() {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data } = useGetProductsQuery({ page: 1, limit: 100, lang: language });
  const products = data?.data.data ?? [];

  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(500);
  const [shippingMethod, setShippingMethod] = useState<'sea' | 'air' | 'rail'>('sea');
  const [containerType, setContainerType] = useState<'twentyFoot' | 'fortyFoot'>('twentyFoot');
  const [hsCode, setHsCode] = useState('');
  const [result, setResult] = useState<LandedResult | null>(null);
  const [loading, setLoading] = useState(false);

  const selected = products.find((item) => item._id === productId);
  const cbm = useMemo(
    () => Number(((selected?.cbmPerUnit ?? 0) * quantity).toFixed(6)),
    [selected, quantity],
  );

  const calculate = async () => {
    if (!selected) {
      toast.error(copy.quote.empty);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/import/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fobPrice: selected.basePrice,
          quantity,
          cbm,
          shippingMethod,
          containerType,
          hsCode: hsCode || selected.hsCode || undefined,
        }),
      });
      const payload = (await response.json()) as { success?: boolean; data?: LandedResult };
      if (!response.ok || !payload.data) throw new Error('calc');
      setResult(payload.data);
    } catch {
      toast.error(copy.quote.empty);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-4xl px-6 py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">B2B</p>
      <h1 className="mt-3 font-display text-3xl font-semibold">{copy.importCalc.title}</h1>
      <p className="mt-3 max-w-2xl text-sm text-ink-muted">{copy.importCalc.intro}</p>

      <div className="mt-10 grid gap-6 border border-line p-6 sm:grid-cols-2">
        <label className="block text-sm sm:col-span-2">
          <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.quote.products}</span>
          <select
            className="mt-2 w-full border-b border-line bg-transparent py-2 outline-none"
            value={productId}
            onChange={(event) => {
              setProductId(event.target.value);
              const product = products.find((item) => item._id === event.target.value);
              if (product?.hsCode) setHsCode(product.hsCode);
            }}
          >
            <option value="">{copy.importCalc.selectProduct}</option>
            {products.map((product) => (
              <option key={product._id} value={product._id}>
                {product.itemCode ? `${product.itemCode} · ` : ''}
                {getProductTitle(product, language)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.quote.qty}</span>
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
            className="mt-2 w-full border-b border-line bg-transparent py-2 outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">HS code</span>
          <input
            value={hsCode}
            onChange={(event) => setHsCode(event.target.value)}
            className="mt-2 w-full border-b border-line bg-transparent py-2 outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.importCalc.shipping}</span>
          <select
            className="mt-2 w-full border-b border-line bg-transparent py-2 outline-none"
            value={shippingMethod}
            onChange={(event) => setShippingMethod(event.target.value as typeof shippingMethod)}
          >
            <option value="sea">Sea</option>
            <option value="air">Air</option>
            <option value="rail">Rail</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.importCalc.container}</span>
          <select
            className="mt-2 w-full border-b border-line bg-transparent py-2 outline-none"
            value={containerType}
            onChange={(event) => setContainerType(event.target.value as typeof containerType)}
          >
            <option value="twentyFoot">20ft</option>
            <option value="fortyFoot">40ft</option>
          </select>
        </label>
        <p className="sm:col-span-2 text-sm text-ink-muted">
          {copy.quote.cbm}: {cbm.toFixed(4)}
        </p>
        <button
          type="button"
          disabled={loading}
          onClick={() => void calculate()}
          className="sm:col-span-2 rounded-full bg-ink px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-canvas disabled:opacity-40"
        >
          {copy.importCalc.calculate}
        </button>
      </div>

      {result ? (
        <div className="mt-10 border border-line p-6">
          <h2 className="font-display text-xl">{copy.importCalc.result}</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {result.breakdown.map((row) => (
              <li key={row.label} className="flex justify-between gap-4">
                <span>{row.label}</span>
                <span>
                  {row.amount.toFixed(2)} {result.currency}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-6 space-y-2">
            {result.breakdown.map((row) => {
              const max = Math.max(...result.breakdown.map((item) => item.amount), 1);
              return (
                <div key={`bar-${row.label}`}>
                  <div className="mb-1 flex justify-between text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                    <span>{row.label}</span>
                    <span>{Math.round((row.amount / max) * 100)}%</span>
                  </div>
                  <div className="h-2 bg-sand">
                    <div className="h-2 bg-sage-dark" style={{ width: `${(row.amount / max) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-sm">
            {copy.importCalc.perUnit}: {result.costPerUnit.toFixed(2)} {result.currency}
          </p>
        </div>
      ) : null}
    </section>
  );
}
