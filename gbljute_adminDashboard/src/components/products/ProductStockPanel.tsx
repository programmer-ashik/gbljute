import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  useAdjustStockMutation,
  useGetStockHistoryQuery,
} from '@/services/api';
import type { Product, StockHistoryType } from '@/types';
import { getErrorMessage } from '@/utils';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import { Pagination } from '@/components/ui/Pagination';

const STOCK_TYPES: Array<{ value: StockHistoryType; label: string; description: string }> = [
  { value: 'in', label: 'Stock in', description: 'Adds quantity' },
  { value: 'out', label: 'Stock out', description: 'Removes quantity' },
  { value: 'adjustment', label: 'Adjustment', description: 'Use + or - quantity' },
  { value: 'sale', label: 'Sale', description: 'Removes quantity' },
  { value: 'return', label: 'Return', description: 'Adds quantity' },
];

interface ProductStockPanelProps {
  product: Product;
}

export function ProductStockPanel({ product }: ProductStockPanelProps) {
  const [page, setPage] = useState(1);
  const [sku, setSku] = useState(product.variants[0]?.sku ?? product.sku ?? '');
  const [type, setType] = useState<StockHistoryType>('in');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');

  const { data, isLoading } = useGetStockHistoryQuery({
    productId: product._id,
    page,
    limit: 8,
  });
  const [adjustStock, { isLoading: isSaving }] = useAdjustStockMutation();

  const history = data?.data.data ?? [];
  const total = data?.data.total ?? 0;
  const skuOptions = (product.variants ?? []).map((variant) => ({
    value: variant.sku,
    label: `${variant.sku} · ${variant.size} / ${variant.color} (${variant.stock})`,
  }));

  const handleSubmit = async () => {
    const amount = Number(quantity);
    if (!sku) {
      toast.error('Select a variant SKU');
      return;
    }
    if (!Number.isInteger(amount) || amount === 0) {
      toast.error('Quantity must be a non-zero whole number');
      return;
    }

    try {
      await adjustStock({
        productId: product._id,
        sku,
        quantity: amount,
        type,
        reason: reason.trim() || undefined,
      }).unwrap();
      toast.success('Stock updated');
      setReason('');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update stock'));
    }
  };

  return (
    <section className="surface-card space-y-4 p-6" aria-labelledby="stock-heading">
      <div>
        <h2 id="stock-heading" className="font-semibold text-heading">Stock</h2>
        <p className="text-sm text-secondaryText">
          Record stock coming in or going out for each variant. Every change is kept in the history below.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Variant SKU" required tooltip="Must match an existing product variant SKU.">
          <AnimatedSelect
            aria-label="Variant SKU"
            value={sku}
            onChange={setSku}
            options={
              skuOptions.length > 0
                ? skuOptions
                : [{ value: sku, label: sku || 'No variant SKU' }]
            }
          />
        </FormField>
        <FormField label="Type" required>
          <AnimatedSelect
            aria-label="Stock movement type"
            value={type}
            onChange={(value) => setType(value as StockHistoryType)}
            options={STOCK_TYPES}
          />
        </FormField>
        <FormField
          label="Quantity"
          required
          tooltip="Whole number. For adjustment, use a negative number to reduce stock."
        >
          <FormInput
            type="number"
            step="1"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </FormField>
        <FormField label="Reason">
          <FormInput
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Optional note"
          />
        </FormField>
      </div>

      <button type="button" className="btn-primary disabled:opacity-60" disabled={isSaving} onClick={() => void handleSubmit()}>
        {isSaving ? 'Saving...' : 'Adjust stock'}
      </button>

      {isLoading && <p className="text-sm text-secondaryText">Loading stock history...</p>}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-surface-foreground text-left text-secondaryText">
            <tr>
              <th className="px-3 py-2 font-medium">Date</th>
              <th className="px-3 py-2 font-medium">SKU</th>
              <th className="px-3 py-2 font-medium">Type</th>
              <th className="px-3 py-2 font-medium">Qty</th>
              <th className="px-3 py-2 font-medium">Before</th>
              <th className="px-3 py-2 font-medium">After</th>
              <th className="px-3 py-2 font-medium">Reason</th>
            </tr>
          </thead>
          <tbody>
            {history.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-secondaryText">
                  No stock history yet
                </td>
              </tr>
            ) : (
              history.map((entry) => (
                <tr key={entry._id} className="border-t border-borderDefault">
                  <td className="px-3 py-2 text-primaryText">
                    {new Date(entry.createdAt).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">{entry.sku}</td>
                  <td className="px-3 py-2 capitalize">{entry.type}</td>
                  <td className="px-3 py-2">{entry.quantity}</td>
                  <td className="px-3 py-2">{entry.previousStock}</td>
                  <td className="px-3 py-2">{entry.newStock}</td>
                  <td className="px-3 py-2 text-mutedText">{entry.reason || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} total={total} limit={8} onPageChange={setPage} />
    </section>
  );
}
