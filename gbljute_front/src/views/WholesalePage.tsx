'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-toastify';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearQuote, hydrateQuote, removeQuoteItem, updateQuoteItem } from '@/store';
import { packingOf, readQuoteDraft } from '@/store/quoteSlice';
import { useCreateQuotationMutation, useLazyGetProductByIdQuery } from '@/services/api';
import { dictTexts, t } from '@/i18n/dictionary';
import { LocaleText } from '@/components/i18n/LocaleText';
import { API_BASE_URL } from '@/utils/constants';
import { authHeaders } from '@/utils/storage';
import { WholesaleCatalog } from './WholesaleCatalog';
import { WholesaleCalculator } from '@/components/wholesale/WholesaleCalculator';
import { MotionListbox } from '@/components/ui/MotionListbox';
import { lineCbm } from '@/utils/cbm';
import { getProductTitle } from '@/utils/productDisplay';
import { quoteDraftFromProduct } from '@/utils/quoteDraft';
import { setSummary } from '@/utils/productSet';
import {
  namesForAllLanguages,
  quotationCustomSpec,
  quotationVariant,
  quoteItemName,
  quoteLineKey,
  quoteVariantLabel,
} from '@/utils/quoteLine';
import { CustomLineBadges } from '@/components/wholesale/CustomLineBadges';
import { ShipmentPlanner } from '@/components/wholesale/ShipmentPlanner';
import { LandedCostCalculator } from '@/components/wholesale/LandedCostCalculator';
import { useShipmentPlan } from '@/components/wholesale/useShipmentPlan';
import { CartonLine } from '@/components/wholesale/CartonLine';
import type { Language, UnitType } from '@/types';


const schema = z.object({
  company: z.string().min(2),
  contactName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  country: z.string().min(2),
  vatId: z.string().optional(),
  estimatedVolume: z.string().optional(),
  message: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

/**
 * The form is kept in sessionStorage while the buyer is on the site, so going to
 * sign in or to the product picker does not wipe what they typed. It is cleared
 * once the quotation is sent, and the browser drops it when the tab closes.
 */
const DRAFT_KEY = 'gbljute_wholesale_form';
type FormDraft = { values: Partial<FormValues>; designFiles: Array<{ url: string; name?: string }> };

function readFormDraft(): FormDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as FormDraft) : null;
  } catch {
    return null;
  }
}

function writeFormDraft(draft: FormDraft | null) {
  try {
    if (draft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* storage unavailable (private mode): the form simply is not kept */
  }
}


const labels = {
  title: dictTexts((c) => c.wholesale.title),
  intro: dictTexts((c) => c.wholesale.intro),
  company: dictTexts((c) => c.wholesale.company),
  contact: dictTexts((c) => c.wholesale.contact),
  email: dictTexts((c) => c.wholesale.email),
  phone: dictTexts((c) => c.wholesale.phone),
  country: dictTexts((c) => c.wholesale.country),
  vat: dictTexts((c) => c.wholesale.vat),
  volume: dictTexts((c) => c.wholesale.volume),
  message: dictTexts((c) => c.wholesale.message),
  submit: dictTexts((c) => c.wholesale.submit),
  sent: dictTexts((c) => c.wholesale.sent),
} as const;

async function downloadPdf(id: string, number: string) {
  const response = await fetch(`${API_BASE_URL}/quotations/${id}/pdf`, {
    credentials: 'include',
    headers: authHeaders(),
  });
  if (!response.ok) throw new Error('pdf');
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${number}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}

export function WholesalePage() {
  const language = useAppSelector((state) => state.locale.language);
  const params = useSearchParams();
  if (params.get('catalog') === '1') {
    return <WholesaleCatalog />;
  }

  return <WholesaleForm language={language} />;
}

function WholesaleForm({ language }: { language: Language }) {
  const copy = t(language);
  const unitOptions = [
    { value: 'piece', label: copy.quote.unitPiece },
    { value: 'set', label: copy.quote.unitSet },
    { value: 'dozen', label: copy.quote.unitDozen },
  ];
  const router = useRouter();
  const dispatch = useAppDispatch();
  const items = useAppSelector((state) => state.quote.items);
  const user = useAppSelector((state) => state.auth.user);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [createQuotation, { isLoading }] = useCreateQuotationMutation();
  const [designFiles, setDesignFiles] = useState<Array<{ url: string; name?: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [lastPdf, setLastPdf] = useState<{ id: string; number: string } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const form = useForm<FormValues>({ resolver: zodResolver(schema) });
  const shipment = useShipmentPlan(items);

  useEffect(() => {
    dispatch(hydrateQuote(readQuoteDraft()));
  }, [dispatch]);

  // Lines saved before names were kept per language: fetch the product once and store its
  // names, so the list follows the language switch. Lines saved before the carton check get
  // the product's real carton the same way.
  const [getProductById] = useLazyGetProductByIdQuery();
  useEffect(() => {
    const missing = items.filter(
      (item) => item.productId && (!item.names || (!item.packingChecked && !item.cartonKey)),
    );
    if (!missing.length) return;
    let cancelled = false;
    for (const item of missing) {
      getProductById({ id: item.productId, lang: language })
        .unwrap()
        .then(({ data }) => {
          if (cancelled) return;
          dispatch(
            updateQuoteItem({
              key: quoteLineKey(item),
              packing: item.packingChecked || item.cartonKey ? undefined : packingOf(quoteDraftFromProduct(data, language)),
              names: namesForAllLanguages((lang) => getProductTitle(data, lang)),
              setContents:
                data.unitType === 'set' && data.setContents?.pieces?.length ? data.setContents : undefined,
            }),
          );
        })
        .catch(() => undefined); // keep the saved name
    }
    return () => {
      cancelled = true;
    };
  }, [items, getProductById, language, dispatch]);

  // Restore what the buyer typed before signing in or picking products, then keep it saved.
  const [draftReady, setDraftReady] = useState(false);
  useEffect(() => {
    const draft = readFormDraft();
    if (draft) {
      for (const [key, value] of Object.entries(draft.values)) {
        if (typeof value === 'string' && value) form.setValue(key as keyof FormValues, value);
      }
      if (Array.isArray(draft.designFiles)) setDesignFiles(draft.designFiles);
    }
    setDraftReady(true);
  }, [form]);

  useEffect(() => {
    if (!draftReady) return;
    writeFormDraft({ values: form.getValues(), designFiles });
    const subscription = form.watch((values) => writeFormDraft({ values: values as Partial<FormValues>, designFiles }));
    return () => subscription.unsubscribe();
  }, [draftReady, form, designFiles]);

  useEffect(() => {
    if (!user) return;
    const current = form.getValues();
    if (!current.email) form.setValue('email', user.email);
    if (!current.contactName && user.name) form.setValue('contactName', user.name);
    if (!current.phone && user.phone) form.setValue('phone', user.phone);
  }, [form, user]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const notesFrom = (values: FormValues) =>
    [
      values.message?.trim(),
      values.country ? `Country: ${values.country}` : '',
      values.vatId ? `VAT: ${values.vatId}` : '',
      values.estimatedVolume ? `Volume: ${values.estimatedVolume}` : '',
    ]
      .filter(Boolean)
      .join('\n');

  const payloadFrom = (values: FormValues) => ({
    client: {
      name: values.contactName,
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
      cartonKey: item.cartonKey,
    })),
    notes: notesFrom(values) || undefined,
    designFiles,
    loadingPort: shipment.port?._id,
    containerPlan: shipment.plan ?? undefined,
  });

  const requireLoginForQuote = () => {
    if (isAuthenticated) return true;
    toast.info(copy.quote.needLoginPreview);
    router.push('/login?next=/wholesale');
    return false;
  };

  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const body = new FormData();
      Array.from(files).forEach((file) => body.append('files', file));
      const response = await fetch(`${API_BASE_URL}/uploads/designs`, {
        method: 'POST',
        body,
        credentials: 'include',
      });
      const payload = (await response.json()) as {
        success?: boolean;
        data?: Array<{ url: string; originalName?: string }>;
      };
      if (!response.ok || !payload.data) {
        throw new Error('upload');
      }
      setDesignFiles((current) => [
        ...current,
        ...payload.data!.map((item) => ({ url: item.url, name: item.originalName })),
      ]);
    } catch {
      toast.error(copy.quote.designUpload);
    } finally {
      setUploading(false);
    }
  };

  const refreshPreview = async (values: FormValues) => {
    if (!requireLoginForQuote()) return;
    if (!items.length) {
      toast.error(copy.quote.empty);
      return;
    }
    setPreviewing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/quotations/preview`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payloadFrom(values)),
      });
      if (response.status === 401) {
        toast.info(copy.quote.needLoginPreview);
        router.push('/login?next=/wholesale');
        return;
      }
      if (!response.ok) throw new Error('preview');
      const blob = await response.blob();
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(blob);
      });
    } catch {
      toast.error(copy.quote.previewFailed);
    } finally {
      setPreviewing(false);
    }
  };

  const openPreview = async (values: FormValues) => {
    if (!items.length) {
      toast.error(copy.quote.empty);
      return;
    }
    if (!requireLoginForQuote()) return;
    setPreviewOpen(true);
    await refreshPreview(values);
  };

  const confirmSave = async () => {
    if (!requireLoginForQuote()) return;
    const valid = await form.trigger();
    if (!valid) {
      setPreviewOpen(false);
      toast.error(copy.quote.checkFields);
      return;
    }
    const values = form.getValues();
    let created;
    try {
      created = await createQuotation(payloadFrom(values)).unwrap();
    } catch {
      // Server messages are English only; show the buyer's language instead.
      toast.error(copy.quote.sendFailed);
      return;
    }
    const id = created.data._id;
    const number = created.data.quotationNumber;
    toast.success(copy.quote.sent);
    setLastPdf({ id, number });
    try {
      await downloadPdf(id, number);
    } catch {
      /* still allow manual download */
    }
    dispatch(clearQuote());
    setDesignFiles([]);
    form.reset();
    writeFormDraft(null);
    setPreviewOpen(false);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
  };

  const fields = [
    ['company', labels.company],
    ['contactName', labels.contact],
    ['email', labels.email],
    ['phone', labels.phone],
    ['country', labels.country],
    ['vatId', labels.vat],
    ['estimatedVolume', labels.volume],
  ] as const;

  return (
    <section className="mx-auto max-w-4xl px-6 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">B2B</p>
      <h1 className="mt-3 font-display text-4xl font-semibold">
        <LocaleText language={language} texts={labels.title} nowrap={false} />
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-ink-muted">
        <LocaleText language={language} texts={labels.intro} nowrap={false} />
      </p>

      {draftReady && !isAuthenticated ? (
        <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-jute bg-sand/40 px-4 py-3 text-sm text-ink">
          <span>{copy.quote.needLogin}</span>
          <Link href="/login?next=/wholesale" className="font-semibold underline underline-offset-4">
            {copy.nav.login}
          </Link>
        </p>
      ) : null}

      <div className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.quote.products}</p>
          <div className="flex flex-wrap gap-2">
            <WholesaleCalculator language={language} />
            <button
              type="button"
              onClick={() => router.push('/wholesale?catalog=1')}
              className="rounded-full bg-sage-dark px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white"
            >
              {copy.quote.addProducts}
            </button>
          </div>
        </div>
        {/* The list comes from localStorage: show it only after mount, so the first client
            render matches the server HTML (no hydration mismatch). */}
        {!draftReady || items.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">{copy.quote.empty}</p>
        ) : (
          <ul className="mt-4 max-h-[min(28rem,60vh)] divide-y divide-line overflow-y-auto border-y border-line">
            {items.map((item) => (
              <li key={quoteLineKey(item)} className="flex flex-wrap items-center gap-3 py-3">
                {item.image ? (
                  <img src={item.image} alt="" className="h-12 w-12 object-cover" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{quoteItemName(item, language)}</p>
                  {item.variant || item.customSpec ? (
                    <p className="text-xs text-ink">{quoteVariantLabel(item, language)}</p>
                  ) : null}
                  <CustomLineBadges item={item} language={language} />
                  {item.setContents ? (
                    <p className="text-xs text-ink">{setSummary(item.setContents, language)}</p>
                  ) : null}
                  <CartonLine item={item} language={language} />
                  <p className="text-xs text-ink-muted">
                    {copy.quote.itemCode}: {item.itemCode || '—'} · {copy.quote.cbm}{' '}
                    {lineCbm(item) > 0 ? lineCbm(item).toFixed(4) : '—'}
                    {item.containerCapacity?.twentyFoot
                      ? ` · ${copy.quote.container20} ${item.containerCapacity.twentyFoot} / ${copy.quote.container40} ${item.containerCapacity.fortyFoot}`
                      : ''}
                  </p>
                </div>
                <MotionListbox
                  aria-label={copy.quote.unit}
                  value={item.unitType}
                  options={unitOptions}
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
                  className="w-16 border border-line bg-transparent px-2 py-1 text-sm"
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
                <button
                  type="button"
                  className="text-xs text-ink-muted"
                  onClick={() => dispatch(removeQuoteItem(quoteLineKey(item)))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {draftReady && items.length > 0 ? (
        <div className="mt-10 space-y-6">
          <ShipmentPlanner plan={shipment} language={language} />
          <LandedCostCalculator plan={shipment} items={items} language={language} />
        </div>
      ) : null}

      <form
        onSubmit={form.handleSubmit(openPreview, () => toast.error(copy.quote.checkFields))}
        noValidate
        className="mt-10 grid gap-5"
      >
        {fields.map(([name, texts]) => {
          const error = form.formState.errors[name];
          const errorId = `wholesale-${name}-error`;
          return (
            <label key={name} className="block text-sm">
              <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">
                <LocaleText language={language} texts={texts} />
              </span>
              <input
                type={name === 'email' ? 'email' : name === 'phone' ? 'tel' : 'text'}
                {...form.register(name)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className={`mt-1 w-full border-b bg-transparent py-2 outline-none ${
                  error ? 'border-red-700' : 'border-line focus:border-ink'
                }`}
              />
              {error ? (
                <span id={errorId} role="alert" className="mt-1 block text-xs text-red-700">
                  {name === 'email' && form.getValues('email')
                    ? copy.quote.fieldEmail
                    : copy.quote.fieldRequired}
                </span>
              ) : null}
            </label>
          );
        })}
        <label className="block text-sm">
          <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">
            <LocaleText language={language} texts={labels.message} />
          </span>
          <textarea
            rows={5}
            {...form.register('message')}
            className="mt-2 w-full border border-line bg-transparent p-3 outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">
            {copy.quote.designUpload}
          </span>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,application/pdf"
            className="mt-2 block w-full text-sm"
            onChange={(event) => void onUpload(event.target.files)}
            disabled={uploading}
          />
          {designFiles.length ? (
            <ul className="mt-2 space-y-1 text-xs text-ink-muted">
              {designFiles.map((file) => (
                <li key={file.url}>{file.name || file.url}</li>
              ))}
            </ul>
          ) : null}
        </label>
        <button
          type="submit"
          disabled={isLoading || uploading || previewing}
          className="mt-2 rounded-full bg-ink px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas disabled:opacity-40"
        >
          {copy.quote.preview}
        </button>
      </form>
      {lastPdf ? (
        <div className="mt-4 flex flex-wrap gap-4">
          <button
            type="button"
            className="text-sm underline"
            onClick={() =>
              window.open(
                `${API_BASE_URL}/quotations/${lastPdf.id}/pdf?inline=1`,
                '_blank',
                'noopener,noreferrer',
              )
            }
          >
            {copy.quote.previewPdf} ({lastPdf.number})
          </button>
          <button
            type="button"
            className="text-sm underline"
            onClick={() => void downloadPdf(lastPdf.id, lastPdf.number)}
          >
            {copy.quote.downloadPdf} ({lastPdf.number})
          </button>
        </div>
      ) : null}

      {previewOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden bg-canvas shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <p className="text-sm font-semibold">{copy.quote.preview}</p>
              <button
                type="button"
                className="text-sm text-ink-muted"
                onClick={() => setPreviewOpen(false)}
              >
                {copy.quote.closePreview}
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto border-b border-line px-5 py-3">
              <p className="mb-2 text-xs uppercase tracking-[0.14em] text-ink-muted">
                {copy.quote.qty}
              </p>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={quoteLineKey(item)} className="flex items-center gap-3 text-sm">
                    <span className="min-w-0 flex-1 truncate">
                      {quoteItemName(item, language)}
                      {item.variant || item.customSpec ? ` · ${quoteVariantLabel(item, language)}` : ''}
                      {item.setContents ? ` · ${setSummary(item.setContents, language)}` : ''}
                      <span className="ml-2 text-xs text-ink-muted">
                        {copy.quote.itemCode}: {item.itemCode || '—'}
                      </span>
                    </span>
                    <input
                      type="number"
                      min={1}
                      className="w-20 border border-line bg-transparent px-2 py-1"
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
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="mt-3 text-xs uppercase tracking-[0.14em] underline"
                disabled={previewing}
                onClick={() => void refreshPreview(form.getValues())}
              >
                {copy.quote.previewPdf}
              </button>
            </div>
            <div className="min-h-0 flex-1 bg-sand">
              {previewUrl ? (
                <iframe title="quotation-preview" src={previewUrl} className="h-[52vh] w-full" />
              ) : (
                <p className="p-6 text-sm text-ink-muted">{previewing ? '…' : copy.quote.previewFailed}</p>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-3 border-t border-line px-5 py-3">
              <button
                type="button"
                className="rounded-full border border-line px-4 py-2 text-xs uppercase tracking-[0.16em]"
                onClick={() => setPreviewOpen(false)}
              >
                {copy.quote.closePreview}
              </button>
              <button
                type="button"
                disabled={isLoading}
                className="rounded-full bg-ink px-4 py-2 text-xs uppercase tracking-[0.16em] text-canvas disabled:opacity-40"
                onClick={() => void confirmSave()}
              >
                {copy.quote.confirmSave}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
