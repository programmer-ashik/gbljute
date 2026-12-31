'use client';

import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-toastify';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearQuote, removeQuoteItem, updateQuoteItem } from '@/store';
import { quotationCustomSpec, quotationVariant, quoteItemName, quoteLineKey, quoteVariantLabel } from '@/utils/quoteLine';
import { CustomLineBadges } from '@/components/wholesale/CustomLineBadges';
import { setSummary } from '@/utils/productSet';
import { useCreateQuotationMutation } from '@/services/api';
import { t } from '@/i18n/dictionary';
import { lineCbm } from '@/utils/cbm';
import { useShopCurrency } from '@/hooks/useShopCurrency';
import { MotionListbox } from '@/components/ui/MotionListbox';
import type { UnitType } from '@/types';

const UNIT_OPTIONS = [
  { value: 'piece', label: 'piece' },
  { value: 'set', label: 'set' },
  { value: 'dozen', label: 'dozen' },
];

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  company: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function QuotationPage() {
  const { language, format } = useShopCurrency('b2b');
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const copy = t(language);
  const router = useRouter();
  const items = useAppSelector((state) => state.quote.items);
  const dispatch = useAppDispatch();
  const [submit, { isLoading }] = useCreateQuotationMutation();
  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  // Items added without a price (price lock) leave the estimate out: the admin quotes it.
  const priced = items.every((item) => typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice) && item.unitPrice > 0);
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const totalCbm = items.reduce((sum, item) => sum + lineCbm(item), 0);

  const onSubmit = async (values: FormValues) => {
    if (!items.length) {
      toast.error(copy.quote.empty);
      return;
    }
    if (!isAuthenticated) {
      toast.info(copy.quote.needLoginPreview);
      router.push('/login?next=/wholesale');
      return;
    }
    await submit({
      client: {
        name: values.name,
        email: values.email,
        phone: values.phone,
        company: values.company,
      },
      items: items.map((item) => ({
        product: item.productId,
        quantity: item.quantity,
        unitType: item.unitType,
        variant: quotationVariant(item.variant),
        customSpec: quotationCustomSpec(item.customSpec),
      })),
      notes: values.notes,
    }).unwrap();
    toast.success(copy.quote.sent);
    dispatch(clearQuote());
    form.reset();
  };

  return (
    <section className="mx-auto max-w-4xl px-6 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">B2B</p>
      <h1 className="mt-3 font-display text-4xl font-semibold">{copy.quote.title}</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-ink-muted">{copy.quote.intro}</p>

      {items.length === 0 ? (
        <p className="mt-10 text-sm text-ink-muted">{copy.quote.empty}</p>
      ) : (
        <ul className="mt-10 divide-y divide-line border-y border-line">
          {items.map((item) => (
            <li key={quoteLineKey(item)} className="flex flex-wrap items-center gap-4 py-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{quoteItemName(item, language)}</p>
                {item.variant || item.customSpec ? (
                  <p className="text-xs text-ink">{quoteVariantLabel(item, language)}</p>
                ) : null}
                <CustomLineBadges item={item} language={language} />
                {item.setContents ? (
                  <p className="text-xs text-ink">{setSummary(item.setContents, language)}</p>
                ) : null}
                {item.itemCode ? (
                  <p className="text-xs text-ink-muted">{item.itemCode}</p>
                ) : null}
              </div>
              <MotionListbox
                aria-label={copy.quote.unit}
                value={item.unitType}
                options={UNIT_OPTIONS}
                onChange={(unitType) =>
                  dispatch(
                    updateQuoteItem({
                      key: quoteLineKey(item),
                      unitType: unitType as UnitType,
                    }),
                  )
                }
              />
              <input
                type="number"
                min={1}
                className="w-20 border border-line bg-transparent px-2 py-1 text-sm"
                value={item.quantity}
                onChange={(event) =>
                  dispatch(
                    updateQuoteItem({
                      key: quoteLineKey(item),
                      quantity: Number(event.target.value),
                    }),
                  )
                }
              />
              <span className="text-sm">
                {copy.quote.cbm}: {lineCbm(item) > 0 ? lineCbm(item).toFixed(4) : '—'}
              </span>
              <button
                type="button"
                className="text-sm text-ink-muted"
                onClick={() => dispatch(removeQuoteItem(quoteLineKey(item)))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-sm">
        {priced ? <>{copy.quote.total}: {format(total)} · </> : null}{copy.quote.cbm}: {totalCbm.toFixed(4)}
      </p>

      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-10 grid gap-4">
        <input className="border-b border-line bg-transparent py-2 text-sm outline-none" placeholder={copy.wholesale.contact} {...form.register('name')} />
        <input className="border-b border-line bg-transparent py-2 text-sm outline-none" placeholder={copy.wholesale.email} {...form.register('email')} />
        <input className="border-b border-line bg-transparent py-2 text-sm outline-none" placeholder={copy.wholesale.phone} {...form.register('phone')} />
        <input className="border-b border-line bg-transparent py-2 text-sm outline-none" placeholder={copy.wholesale.company} {...form.register('company')} />
        <textarea className="border-b border-line bg-transparent py-2 text-sm outline-none" rows={4} placeholder={copy.wholesale.message} {...form.register('notes')} />
        <button
          type="submit"
          disabled={isLoading || items.length === 0}
          className="mt-4 w-full rounded-full bg-sage-dark py-4 text-sm font-bold uppercase tracking-[0.18em] text-white disabled:opacity-40"
        >
          {copy.quote.submit}
        </button>
      </form>
    </section>
  );
}
