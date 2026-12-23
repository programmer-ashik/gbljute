import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import { API_BASE_URL, getAccessToken } from '@/utils';
import { TemplateImageField } from './EditorialCatalogueSettings';
import { HeadlessSelect, PageHeader, TabPanel, Tabs, useConfirm } from '@/components/ui';
import { PageDesigner, type DesignerData } from '@/components/pdfDesigner/PageDesigner';
import { starterElements } from '@/components/pdfDesigner/elements';
import {
  DESIGN_LANGUAGES,
  THEME_PRESETS,
  type CatalogueDesign,
  type CatalogueDesignAdmin,
  type DesignBar,
  type DesignFont,
  type DesignFullPage,
  type DesignLanguage,
  type HeaderSlot,
  type Localized,
  type ProductField,
  type TableColumn,
  type ThemeColors,
} from '@/types/catalogueDesign.types';

/* ---------------- labels ---------------- */
const TABS = [
  ['theme', 'Colours & fonts'],
  ['bars', 'Header & footer'],
  ['cover', 'Cover page'],
  ['contents', 'Contents page'],
  ['products', 'Product pages'],
  ['back', 'Thank-you page'],
  ['brand', 'Brand'],
] as const;
type Tab = (typeof TABS)[number][0];

const LANGUAGE_LABEL: Record<DesignLanguage, string> = { en: 'English', es: 'Español', nl: 'Nederlands', de: 'Deutsch', ar: 'العربية' };
const FONT_LABEL: Record<DesignFont, string> = { jakarta: 'Plus Jakarta Sans (website headings)', inter: 'Inter (website text)', serif: 'Classic serif (Georgia)', sans: 'Plain sans (Helvetica / Arial)' };
const SLOT_LABEL: Record<HeaderSlot, string> = { none: 'Empty', brand: 'Brand name', logo: 'Logo', text: 'Custom text', section: 'Collection / page name', page: 'Page number', date: 'Month and year', website: 'Website', catalogueTitle: 'Catalogue title' };
const FIELD_LABEL: Record<ProductField, string> = { description: 'Description', material: 'Material', moq: 'MOQ (minimum order)', hsCode: 'HS code', origin: 'Origin', itemCode: 'Item code', customizable: '"Customizable" badge' };
const COLUMN_LABEL: Record<TableColumn, string> = { sku: 'SKU', color: 'Colour', size: 'Size', dimensions: 'Dimensions', weight: 'Weight' };
const COLOR_LABEL: Record<keyof ThemeColors, string> = {
  primary: 'Main colour (titles, links, page numbers)', primaryDark: 'Dark main colour', page: 'Page background', card: 'Card background', text: 'Text',
  muted: 'Soft text', accent: 'Accent (numbers, labels)', line: 'Lines and empty photo areas', tableHeader: 'Table header', tableHeaderText: 'Table header text', tableStripe: 'Table stripe rows',
};
const QR_LABEL: Record<DesignFullPage['qrTarget'], string> = { catalogue: 'Online catalogue', quote: 'Request a quotation', contact: 'Contact page', register: 'Buyer registration' };

/* ---------------- small inputs ---------------- */
function moveItem<T>(rows: T[], from: number, to: number): T[] {
  if (to < 0 || to >= rows.length) return rows;
  const next = [...rows];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

const inputClass = 'mt-1 w-full rounded border border-slate-300 p-2 text-sm';

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return <fieldset className="space-y-3 rounded-lg border border-slate-200 p-4">
    <legend className="px-1 text-sm font-semibold text-slate-800">{title}</legend>
    {hint && <p className="text-xs text-slate-500">{hint}</p>}
    {children}
  </fieldset>;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />{label}</label>;
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <label className="block text-sm">{label}
    <span className="mt-1 flex items-center gap-2">
      <input type="color" className="h-9 w-12 cursor-pointer rounded border border-slate-300" value={value} onChange={e => onChange(e.target.value)} />
      <input className="w-28 rounded border border-slate-300 p-2 font-mono text-xs" value={draft} maxLength={7}
        onChange={e => { setDraft(e.target.value); if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) onChange(e.target.value.toLowerCase()); }} />
    </span>
  </label>;
}

function Range({ label, value, min, max, step = 1, unit, onChange }: { label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (value: number) => void }) {
  return <label className="block text-sm">{label} <span className="text-slate-500">({value} {unit})</span>
    <input type="range" className="mt-1 w-full" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
  </label>;
}

function Select<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return <div className="block text-sm"><span aria-hidden="true">{label}</span>
    <div className="mt-1"><HeadlessSelect aria-label={label} value={String(value)} onChange={v => onChange(options.find(([key]) => String(key) === v)![0])}
      options={options.map(([key, text]) => ({ value: String(key), label: text }))} /></div>
  </div>;
}

function LText({ label, value, language, onChange, multiline, max = 400 }: { label: string; value: Localized; language: DesignLanguage; onChange: (value: Localized) => void; multiline?: boolean; max?: number }) {
  const props = {
    className: inputClass,
    value: value[language] ?? '',
    maxLength: max,
    dir: 'auto' as const,
    placeholder: language !== 'en' && value.en ? `Empty: uses English ("${value.en.slice(0, 40)}${value.en.length > 40 ? '…' : ''}")` : '',
    onChange: (e: { target: { value: string } }) => onChange({ ...value, [language]: e.target.value }),
  };
  return <label className="block text-sm">{label} <span className="text-xs text-slate-400">({LANGUAGE_LABEL[language]})</span>
    {multiline ? <textarea rows={3} {...props} /> : <input {...props} />}
  </label>;
}

function OrderList<K extends string>({ rows, labels, onChange }: { rows: { key: K; enabled: boolean }[]; labels: Record<K, string>; onChange: (rows: { key: K; enabled: boolean }[]) => void }) {
  const move = (index: number, step: number) => onChange(moveItem(rows, index, index + step));
  return <ul className="divide-y divide-slate-100 rounded border border-slate-200">
    {rows.map((row, index) => <li key={row.key} className="flex items-center gap-2 px-3 py-2 text-sm">
      <input type="checkbox" checked={row.enabled} aria-label={`Show ${labels[row.key]}`} onChange={e => onChange(rows.map((r, i) => i === index ? { ...r, enabled: e.target.checked } : r))} />
      <span className={row.enabled ? '' : 'text-slate-400'}>{labels[row.key]}</span>
      <span className="ml-auto flex gap-1">
        <button type="button" className="rounded border px-2 text-xs disabled:opacity-30" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move up">↑</button>
        <button type="button" className="rounded border px-2 text-xs disabled:opacity-30" disabled={index === rows.length - 1} onClick={() => move(index, 1)} aria-label="Move down">↓</button>
      </span>
    </li>)}
  </ul>;
}

/* ---------------- page ---------------- */
type Category = { _id: string; slug: string; name: string; parentCategory?: string | null; isActive?: boolean };

export function PdfTemplatePage() {
  const confirm = useConfirm();
  const [admin, setAdmin] = useState<CatalogueDesignAdmin>();
  const [design, setDesign] = useState<CatalogueDesign>();
  const [tab, setTab] = useState<Tab>('theme');
  const [language, setLanguage] = useState<DesignLanguage>('en');
  const [zoom, setZoom] = useState(0.55);
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewState, setPreviewState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [previewError, setPreviewError] = useState('');
  const [busy, setBusy] = useState<'' | 'save' | 'pdf' | 'restore'>('');
  const [categories, setCategories] = useState<Category[]>([]);
  const requestId = useRef(0);
  const [designerFor, setDesignerFor] = useState<'cover' | 'back' | null>(null);
  const [designerData, setDesignerData] = useState<DesignerData>({ collections: [], phones: [], emails: [], addresses: [], sampleImage: '' });

  const headers = useCallback(() => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${getAccessToken() || ''}` }), []);
  const load = useCallback(async () => {
    const response = await fetch(`${API_BASE_URL}/catalogue/design`, { headers: headers(), cache: 'no-store' });
    const payload = await response.json().catch(() => ({})) as { data?: CatalogueDesignAdmin; message?: string };
    if (!response.ok || !payload.data) throw new Error(payload.message || 'Could not load the PDF template');
    setAdmin(payload.data);
    setDesign(payload.data.design);
  }, [headers]);

  useEffect(() => {
    load().catch(error => toast.error(String(error instanceof Error ? error.message : error)));
    fetch(`${API_BASE_URL}/categories?limit=200`, { headers: headers() })
      .then(r => r.json())
      .then(payload => setCategories(((payload.data?.data || []) as Category[]).filter(row => !row.parentCategory)))
      .catch(() => undefined);
  }, [load, headers]);

  /* data shown in the designer's live fields */
  useEffect(() => {
    let cancelled = false;
    const lang = `lang=${language}`;
    Promise.all([
      fetch(`${API_BASE_URL}/catalogue/pages`, { headers: { 'x-language': language } }).then(r => r.ok ? r.json() : null).catch(() => null),
      fetch(`${API_BASE_URL}/cms/public?${lang}`).then(r => r.ok ? r.json() : null).catch(() => null),
    ]).then(([pages, cms]) => {
      if (cancelled) return;
      const cats = (pages?.categories ?? []) as { slug: string; name: string }[];
      const products = (pages?.products ?? []) as { bookCategory?: string; image?: string; customizable?: boolean }[];
      const contact = (cms?.data ?? cms)?.contact ?? {};
      setDesignerData({
        collections: cats.map(c => ({ name: c.name, count: products.filter(p => p.bookCategory === c.slug).length })).filter(c => c.count > 0),
        phones: contact.phones ?? [],
        emails: contact.emails ?? [],
        addresses: contact.addresses ?? [],
        sampleImage: (products.find(p => p.customizable && p.image) ?? products.find(p => p.image))?.image ?? '',
      });
    });
    return () => { cancelled = true; };
  }, [language]);

  /* live preview (debounced) */
  useEffect(() => {
    if (!design) return;
    const id = ++requestId.current;
    setPreviewState('loading');
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/catalogue/design/preview`, { method: 'POST', headers: headers(), body: JSON.stringify({ design, language }) });
        if (!response.ok) {
          const payload = await response.json().catch(() => ({})) as { message?: string; errors?: { message?: string }[] };
          throw new Error(payload.errors?.[0]?.message || payload.message || 'Preview failed');
        }
        const html = await response.text();
        if (id !== requestId.current) return;
        setPreviewHtml(html);
        setPreviewState('idle');
        setPreviewError('');
      } catch (error) {
        if (id !== requestId.current) return;
        setPreviewState('error');
        setPreviewError(error instanceof Error ? error.message : 'Preview failed');
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [design, language, headers]);

  const zoomedHtml = useMemo(() => previewHtml.replace('</style>', `html{zoom:${zoom}}</style>`), [previewHtml, zoom]);
  const dirty = useMemo(() => !!admin && !!design && JSON.stringify(admin.design) !== JSON.stringify(design), [admin, design]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!design || !admin) return <p className="p-6 text-sm text-slate-500">Loading PDF template…</p>;

  const update = (fn: (draft: CatalogueDesign) => void) => setDesign(old => {
    if (!old) return old;
    const next = structuredClone(old);
    fn(next);
    return next;
  });

  const save = async () => {
    setBusy('save');
    try {
      const response = await fetch(`${API_BASE_URL}/catalogue/design`, { method: 'PUT', headers: headers(), body: JSON.stringify({ design }) });
      const payload = await response.json().catch(() => ({})) as { data?: CatalogueDesignAdmin; message?: string; errors?: { message?: string }[] };
      if (!response.ok || !payload.data) throw new Error(payload.errors?.[0]?.message || payload.message || 'Save failed');
      setAdmin(payload.data);
      setDesign(payload.data.design);
      toast.success('PDF template saved. The public "Download PDF" now uses it.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Save failed');
    } finally { setBusy(''); }
  };

  const testPdf = async () => {
    setBusy('pdf');
    try {
      const response = await fetch(`${API_BASE_URL}/catalogue/design/test-pdf`, { method: 'POST', headers: headers(), body: JSON.stringify({ design, language }) });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as { message?: string };
        throw new Error(payload.message || 'Could not create the PDF');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `catalogue-test-${language}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not create the PDF');
    } finally { setBusy(''); }
  };

  const restore = async (index: number) => {
    const ok = await confirm({
      title: 'Restore this version?',
      message: 'The saved design is replaced by this version. Your current saved design stays in the version list.',
      confirmLabel: 'Restore version',
    });
    if (!ok) return;
    setBusy('restore');
    try {
      const response = await fetch(`${API_BASE_URL}/catalogue/design/restore/${index}`, { method: 'POST', headers: headers() });
      const payload = await response.json().catch(() => ({})) as { data?: CatalogueDesignAdmin; message?: string };
      if (!response.ok || !payload.data) throw new Error(payload.message || 'Restore failed');
      setAdmin(payload.data);
      setDesign(payload.data.design);
      toast.success('Version restored.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Restore failed');
    } finally { setBusy(''); }
  };

  const applyPreset = (preset: keyof typeof THEME_PRESETS) => update(d => {
    const colors = THEME_PRESETS[preset].colors;
    d.theme.preset = preset;
    d.theme.colors = { ...colors };
    d.cover.background = colors.primary;
    d.cover.accentColor = colors.accent;
    d.cover.textColor = colors.page;
    d.back.background = colors.primaryDark;
    d.back.accentColor = colors.accent;
    d.back.textColor = colors.page;
    d.header.textColor = colors.muted;
    d.footer.textColor = colors.muted;
    d.header.background = colors.page;
    d.footer.background = colors.page;
  });

  /* ---------- tab bodies ---------- */
  const barEditor = (kind: 'header' | 'footer') => {
    const bar: DesignBar = design[kind];
    const set = (fn: (b: DesignBar) => void) => update(d => fn(d[kind]));
    const slots = Object.entries(SLOT_LABEL) as [HeaderSlot, string][];
    return <Section title={kind === 'header' ? 'Header (top of inner pages)' : 'Footer (bottom of inner pages)'}>
      <Toggle label={`Show ${kind}`} checked={bar.enabled} onChange={v => set(b => { b.enabled = v; })} />
      {bar.enabled && <>
        <div className="grid gap-3 sm:grid-cols-3">
          <Select label="Left" value={bar.left} options={slots} onChange={v => set(b => { b.left = v; })} />
          <Select label="Centre" value={bar.center} options={slots} onChange={v => set(b => { b.center = v; })} />
          <Select label="Right" value={bar.right} options={slots} onChange={v => set(b => { b.right = v; })} />
        </div>
        {[bar.left, bar.center, bar.right].includes('text') && <LText label="Custom text" language={language} max={120} value={bar.text} onChange={v => set(b => { b.text = v; })} />}
        <div className="grid gap-3 sm:grid-cols-2">
          <ColorField label="Text colour" value={bar.textColor} onChange={v => set(b => { b.textColor = v; })} />
          <Range label="Text size" value={bar.size} min={6} max={14} step={0.5} unit="pt" onChange={v => set(b => { b.size = v; })} />
        </div>
        <Toggle label="Same background as the page" checked={bar.transparent} onChange={v => set(b => { b.transparent = v; })} />
        {!bar.transparent && <ColorField label="Background colour" value={bar.background} onChange={v => set(b => { b.background = v; })} />}
        <Toggle label="Divider line" checked={bar.divider} onChange={v => set(b => { b.divider = v; })} />
      </>}
    </Section>;
  };

  const fullPageEditor = (kind: 'cover' | 'back') => {
    const page = design[kind];
    const set = (fn: (p: CatalogueDesign['cover'] & CatalogueDesign['back']) => void) => update(d => fn(d[kind] as CatalogueDesign['cover'] & CatalogueDesign['back']));
    return <>
      <Section title={kind === 'cover' ? 'Cover page' : 'Thank-you / back page'}>
        <Toggle label={`Show ${kind === 'cover' ? 'cover' : 'thank-you'} page`} checked={page.enabled} onChange={v => set(p => { p.enabled = v; })} />
        <Select label="How to design this page" value={page.mode} options={[['template', 'Simple form (fill in fields)'], ['custom', 'Free design (drag and drop)']]}
          onChange={v => set(p => { p.mode = v; if (v === 'custom' && !p.canvas.elements.length) p.canvas.elements = starterElements(kind, kind === 'cover' ? 'split' : 'contact', p, design, designerData.sampleImage); })} />
        {page.mode === 'custom' && <div className="rounded border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
          <p>Place text, images, shapes, your logo, QR codes and live fields anywhere on the page. {page.canvas.elements.length} element{page.canvas.elements.length === 1 ? '' : 's'} on the page.</p>
          <button type="button" className="btn-primary mt-2" onClick={() => setDesignerFor(kind)}>Open designer</button>
        </div>}
        {page.mode === 'template' && <Select label="Layout" value={page.layout} options={[['split', 'Text left, photo right'], ['centered', 'Centred text, photo below'], ['full', 'Photo fills the page, text on top']]} onChange={v => set(p => { p.layout = v; })} />}
      </Section>
      {page.mode === 'template' && <>
      <Section title="Text">
        <LText label="Small label above the title" language={language} max={120} value={page.kicker} onChange={v => set(p => { p.kicker = v; })} />
        <LText label="Title" language={language} max={160} value={page.title} onChange={v => set(p => { p.title = v; })} />
        <LText label="Text" language={language} max={600} multiline value={page.text} onChange={v => set(p => { p.text = v; })} />
        {kind === 'cover' && <>
          <Toggle label="List the collections with product counts" checked={design.cover.showCollections} onChange={v => update(d => { d.cover.showCollections = v; })} />
          <Toggle label="Top bar with brand and catalogue title" checked={design.cover.showHeaderBar} onChange={v => update(d => { d.cover.showHeaderBar = v; })} />
        </>}
        {kind === 'back' && <>
          <Toggle label="Phones, WhatsApp and email (from Website › Settings)" checked={design.back.showContacts} onChange={v => update(d => { d.back.showContacts = v; })} />
          <Toggle label="Office addresses (from Website › Settings)" checked={design.back.showAddresses} onChange={v => update(d => { d.back.showAddresses = v; })} />
        </>}
      </Section>
      <Section title="Colours">
        <div className="grid gap-3 sm:grid-cols-3">
          <ColorField label="Background" value={page.background} onChange={v => set(p => { p.background = v; })} />
          <ColorField label="Text" value={page.textColor} onChange={v => set(p => { p.textColor = v; })} />
          <ColorField label="Accent" value={page.accentColor} onChange={v => set(p => { p.accentColor = v; })} />
        </div>
      </Section>
      <Section title="Images" hint={kind === 'cover' ? 'Without a photo, the cover uses the first customizable product photo.' : undefined}>
        <TemplateImageField label="Main photo" guide="pdfPhoto" value={page.image} onChange={v => set(p => { p.image = v; })} />
        <Select label="Photo shape" value={page.imageRatio} options={[['4:5', '4:5 portrait'], ['3:4', '3:4 portrait'], ['1:1', 'Square']]} onChange={v => set(p => { p.imageRatio = v; })} />
        <TemplateImageField label="Background image (optional)" guide="pdfBackground" value={page.backgroundImage} onChange={v => set(p => { p.backgroundImage = v; })} />
        {(page.backgroundImage || page.layout === 'full') && <Range label="Colour layer strength over the image" value={page.overlayOpacity} min={0} max={95} unit="%" onChange={v => set(p => { p.overlayOpacity = v; })} />}
      </Section>
      <Section title="QR code and date">
        <Toggle label="Show QR code" checked={page.showQr} onChange={v => set(p => { p.showQr = v; })} />
        {page.showQr && <>
          <Select label="QR code opens" value={page.qrTarget} options={Object.entries(QR_LABEL) as [DesignFullPage['qrTarget'], string][]} onChange={v => set(p => { p.qrTarget = v; })} />
          <LText label="Text next to the QR code" language={language} max={160} value={page.qrText} onChange={v => set(p => { p.qrText = v; })} />
        </>}
        <Toggle label="Show month and year" checked={page.showDate} onChange={v => set(p => { p.showDate = v; })} />
      </Section>
      </>}
    </>;
  };

  const body: Record<Tab, ReactNode> = {
    theme: <>
      <Section title="Ready-made themes" hint="A theme sets all colours below, plus the cover and thank-you page colours. You can change any colour after.">
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(THEME_PRESETS) as (keyof typeof THEME_PRESETS)[]).map(key => <button key={key} type="button" onClick={() => applyPreset(key)}
            className={`flex items-center gap-2 rounded border p-2 text-left text-sm ${design.theme.preset === key ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-300'}`}>
            <span className="flex">{(['primary', 'page', 'accent'] as const).map(c => <span key={c} className="h-6 w-6 rounded-full border border-white" style={{ background: THEME_PRESETS[key].colors[c] }} />)}</span>
            {THEME_PRESETS[key].label}
          </button>)}
        </div>
      </Section>
      <Section title="Colours">
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(COLOR_LABEL) as (keyof ThemeColors)[]).map(key => <ColorField key={key} label={COLOR_LABEL[key]} value={design.theme.colors[key]} onChange={v => update(d => { d.theme.colors[key] = v; d.theme.preset = 'custom'; })} />)}
        </div>
      </Section>
      <Section title="Fonts">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Headings" value={design.theme.fonts.heading} options={Object.entries(FONT_LABEL) as [DesignFont, string][]} onChange={v => update(d => { d.theme.fonts.heading = v; })} />
          <Select label="Text" value={design.theme.fonts.body} options={Object.entries(FONT_LABEL) as [DesignFont, string][]} onChange={v => update(d => { d.theme.fonts.body = v; })} />
        </div>
      </Section>
      <Section title="Text sizes">
        <Range label="Cover title" value={design.theme.sizes.coverTitle} min={18} max={64} unit="pt" onChange={v => update(d => { d.theme.sizes.coverTitle = v; })} />
        <Range label="Page titles" value={design.theme.sizes.pageTitle} min={12} max={40} unit="pt" onChange={v => update(d => { d.theme.sizes.pageTitle = v; })} />
        <Range label="Product names" value={design.theme.sizes.productTitle} min={9} max={26} step={0.5} unit="pt" onChange={v => update(d => { d.theme.sizes.productTitle = v; })} />
        <Range label="Body text" value={design.theme.sizes.body} min={6.5} max={13} step={0.5} unit="pt" onChange={v => update(d => { d.theme.sizes.body = v; })} />
        <Range label="Table text" value={design.theme.sizes.table} min={6} max={11} step={0.5} unit="pt" onChange={v => update(d => { d.theme.sizes.table = v; })} />
      </Section>
      <Section title="Shape and spacing">
        <Select label="Corners" value={design.theme.radius} options={[['none', 'Sharp'], ['small', 'Slightly rounded'], ['large', 'Rounded']]} onChange={v => update(d => { d.theme.radius = v; })} />
        <Range label="Page side margins" value={design.theme.margin} min={8} max={25} unit="mm" onChange={v => update(d => { d.theme.margin = v; })} />
      </Section>
    </>,
    bars: <>{barEditor('header')}{barEditor('footer')}</>,
    cover: fullPageEditor('cover'),
    back: fullPageEditor('back'),
    contents: <>
      <Section title="Contents page" hint="Page 2: your collections, how to order and a price note.">
        <Toggle label="Show contents page" checked={design.contents.enabled} onChange={v => update(d => { d.contents.enabled = v; })} />
        <LText label="Small label at the top" language={language} max={120} value={design.contents.kicker} onChange={v => update(d => { d.contents.kicker = v; })} />
      </Section>
      <Section title="Collections">
        <Toggle label="Show collection cards" checked={design.contents.showCollections} onChange={v => update(d => { d.contents.showCollections = v; })} />
        <LText label="Title" language={language} max={120} value={design.contents.collectionsTitle} onChange={v => update(d => { d.contents.collectionsTitle = v; })} />
      </Section>
      <Section title="How to order">
        <Toggle label="Show steps" checked={design.contents.showSteps} onChange={v => update(d => { d.contents.showSteps = v; })} />
        <LText label="Title" language={language} max={120} value={design.contents.stepsTitle} onChange={v => update(d => { d.contents.stepsTitle = v; })} />
        {design.contents.steps.map((step, index) => <div key={index} className="space-y-2 rounded border border-slate-200 p-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">Step {index + 1}
            <span className="flex gap-1">
              <button type="button" className="rounded border px-2 disabled:opacity-30" disabled={index === 0} onClick={() => update(d => { d.contents.steps = moveItem(d.contents.steps, index, index - 1); })}>↑</button>
              <button type="button" className="rounded border px-2 disabled:opacity-30" disabled={index === design.contents.steps.length - 1} onClick={() => update(d => { d.contents.steps = moveItem(d.contents.steps, index, index + 1); })}>↓</button>
              <button type="button" className="rounded border px-2 text-red-700" onClick={() => update(d => { d.contents.steps.splice(index, 1); })}>Remove</button>
            </span>
          </div>
          <LText label="Step title" language={language} max={80} value={step.title} onChange={v => update(d => { const row = d.contents.steps[index]; if (row) row.title = v; })} />
          <LText label="Step text" language={language} max={240} value={step.text} onChange={v => update(d => { const row = d.contents.steps[index]; if (row) row.text = v; })} />
        </div>)}
        <button type="button" className="btn-secondary" disabled={design.contents.steps.length >= 8} onClick={() => update(d => { d.contents.steps.push({ title: { en: 'New step', es: '', nl: '', de: '', ar: '' }, text: { en: '', es: '', nl: '', de: '', ar: '' } }); })}>Add step</button>
      </Section>
      <Section title="Price note">
        <Toggle label="Show price note" checked={design.contents.showPriceNote} onChange={v => update(d => { d.contents.showPriceNote = v; })} />
        <LText label="Note" language={language} max={300} multiline value={design.contents.priceNote} onChange={v => update(d => { d.contents.priceNote = v; })} />
      </Section>
    </>,
    products: <>
      <Section title="Layout">
        <Select label="Products per page" value={design.products.perPage} options={[[1, '1 – large photo, full variant table'], [2, '2 – balanced (recommended)'], [4, '4 – compact grid']]} onChange={v => update(d => { d.products.perPage = v; })} />
        <Select label="Main photo shape" value={design.products.imageRatio} options={[['4:5', '4:5 portrait (site standard)'], ['1:1', 'Square']]} onChange={v => update(d => { d.products.imageRatio = v; })} />
        <Select label="Extra small photos" value={design.products.extraImages} options={[[0, 'None'], [2, 'Up to 2'], [4, 'Up to 4']]} onChange={v => update(d => { d.products.extraImages = v; })} />
        <Select label="Order products by" value={design.products.sort} options={[['name', 'Name'], ['sku', 'Item code']]} onChange={v => update(d => { d.products.sort = v; })} />
        <Toggle label="QR code to the product page" checked={design.products.showQr} onChange={v => update(d => { d.products.showQr = v; })} />
      </Section>
      <Section title="Product details" hint="Tick what to show and use the arrows to set the order. Empty details are skipped automatically.">
        <OrderList rows={design.products.fields} labels={FIELD_LABEL} onChange={rows => update(d => { d.products.fields = rows; })} />
      </Section>
      <Section title="Variant table columns">
        <OrderList rows={design.products.columns} labels={COLUMN_LABEL} onChange={rows => update(d => { d.products.columns = rows; })} />
      </Section>
      <Section title="Collection divider pages" hint="A full page with the collection photo before its products.">
        <Toggle label="Show divider pages" checked={design.dividers.enabled} onChange={v => update(d => { d.dividers.enabled = v; })} />
        {design.dividers.enabled && <>
          <Toggle label="Show collection description" checked={design.dividers.showDescription} onChange={v => update(d => { d.dividers.showDescription = v; })} />
          <Toggle label="Show product count" checked={design.dividers.showCount} onChange={v => update(d => { d.dividers.showCount = v; })} />
        </>}
      </Section>
      <Section title="Collections in the PDF" hint="Nothing ticked = all collections that have published products.">
        {categories.length === 0 && <p className="text-xs text-slate-500">No collections found.</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          {categories.map(cat => <Toggle key={cat._id} label={cat.name} checked={design.products.categories.includes(cat.slug)}
            onChange={v => update(d => { d.products.categories = v ? [...d.products.categories, cat.slug] : d.products.categories.filter(s => s !== cat.slug); })} />)}
        </div>
      </Section>
    </>,
    brand: <Section title="Brand" hint="Used in the header, footer, cover and thank-you page.">
      <label className="block text-sm">Brand name<input className={inputClass} maxLength={60} value={design.brand.name} onChange={e => update(d => { d.brand.name = e.target.value; })} /></label>
      <label className="block text-sm">Website shown in the PDF<input className={inputClass} maxLength={120} value={design.brand.website} onChange={e => update(d => { d.brand.website = e.target.value; })} /></label>
      <LText label="Catalogue title" language={language} max={120} value={design.brand.catalogueTitle} onChange={v => update(d => { d.brand.catalogueTitle = v; })} />
      <TemplateImageField label="Logo for light pages" guide="pdfLogo" value={design.brand.logo} onChange={v => update(d => { d.brand.logo = v; })} />
      <p className="-mt-2 text-xs text-slate-500">Leave empty to use the header logo from Book view settings.</p>
      <TemplateImageField label="Logo for dark pages (cover)" guide="pdfLogo" value={design.brand.logoOnDark} onChange={v => update(d => { d.brand.logoOnDark = v; })} />
    </Section>,
  };

  return <div className="space-y-4">
    {designerFor && <PageDesigner
      kind={designerFor}
      page={design[designerFor]}
      design={design}
      data={designerData}
      language={language}
      onLanguage={setLanguage}
      onChange={next => setDesign(old => old && ({ ...old, [designerFor]: next }))}
      onClose={() => setDesignerFor(null)}
    />}
    <PageHeader
      title="Catalogue PDF template"
      description={<>Controls the catalogue PDF behind every “Download PDF” button. An uploaded ready-made PDF (Front templates page) still takes priority.</>}
      breadcrumbs={[{ label: 'Documents' }, { label: 'Catalogue PDF' }]}
      actions={<>
        <div className="flex items-center gap-2 text-sm text-secondary-text"><span aria-hidden="true">Language</span>
          <HeadlessSelect aria-label="Language" size="sm" className="w-36" value={language} onChange={v => setLanguage(v as DesignLanguage)}
            options={DESIGN_LANGUAGES.map(code => ({ value: code, label: LANGUAGE_LABEL[code] }))} />
        </div>
        <button type="button" className="btn-secondary" disabled={!!busy} onClick={testPdf}>{busy === 'pdf' ? 'Creating PDF…' : 'Download test PDF'}</button>
        <button type="button" className="btn-primary" disabled={!!busy || !dirty} onClick={save}>{busy === 'save' ? 'Saving…' : dirty ? 'Save template' : 'Saved'}</button>
      </>}
    />

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="space-y-4">
        <Tabs label="Template sections" wrap className="!mb-0" value={tab} onChange={setTab} tabs={TABS.map(([id, label]) => ({ id, label }))} />
        <p className="text-xs text-slate-500">Text fields edit the <b>{LANGUAGE_LABEL[language]}</b> version. Switch the language at the top to write the other versions; empty ones use English.</p>
        <TabPanel id={tab} active className="space-y-4">{body[tab]}</TabPanel>

        <Section title="Versions and reset">
          <p className="text-xs text-slate-500">Each save keeps the previous design. The last 5 can be put back.</p>
          {admin.history.length === 0 ? <p className="text-sm text-slate-500">No earlier versions yet.</p> : <ul className="space-y-1 text-sm">
            {admin.history.map(entry => <li key={entry.index} className="flex items-center justify-between gap-2">
              <span>{new Date(entry.savedAt).toLocaleString()}</span>
              <button type="button" className="text-sm underline disabled:opacity-40" disabled={!!busy} onClick={() => restore(entry.index)}>Restore</button>
            </li>)}
          </ul>}
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="button" className="btn-secondary" disabled={!dirty} onClick={() => setDesign(admin.design)}>Discard unsaved changes</button>
            <button type="button" className="btn-secondary" onClick={async () => {
              const ok = await confirm({
                title: 'Reset to the default design?',
                message: 'Every setting goes back to the original forest green design. Nothing is saved until you press Save.',
                confirmLabel: 'Reset',
                danger: true,
              });
              if (ok) setDesign(structuredClone(admin.defaults));
            }}>Reset to default</button>
          </div>
        </Section>
      </div>

      <div className="xl:sticky xl:top-4 xl:self-start">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold">Live preview {previewState === 'loading' && <span className="font-normal text-slate-500">· updating…</span>}</span>
          <div className="flex items-center gap-2"><span aria-hidden="true">Zoom</span>
            <HeadlessSelect aria-label="Zoom" size="sm" className="w-24" value={String(zoom)} onChange={v => setZoom(Number(v))}
              options={[0.4, 0.55, 0.7, 0.85, 1].map(z => ({ value: String(z), label: `${Math.round(z * 100)}%` }))} />
          </div>
        </div>
        {previewState === 'error' && <p role="alert" className="mb-2 rounded bg-red-50 p-2 text-sm text-red-800">{previewError}</p>}
        <iframe title="PDF preview" sandbox="" srcDoc={zoomedHtml} className="h-[80vh] w-full rounded border border-slate-300 bg-slate-400" />
        <p className="mt-2 text-xs text-slate-500">The preview shows the first product pages only. Use "Download test PDF" to see every page exactly as buyers get it.</p>
      </div>
    </div>
  </div>;
}
