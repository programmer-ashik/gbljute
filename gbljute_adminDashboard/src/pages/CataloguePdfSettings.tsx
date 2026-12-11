import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useUpdateCataloguePdfTemplateMutation } from '@/services/api';
import type { AppSettings } from '@/types';
import { API_BASE_URL, getErrorMessage } from '@/utils';

type Template = NonNullable<AppSettings['cataloguePdfTemplate']>;
const categories = [
  ['bags','Bags'], ['tote-bags','Tote Bags'], ['rugs','Rugs'],
  ['seagrass-home-decor','Seagrass Home Decor'], ['jute-home-decor','Jute Made Home Decor'],
] as const;
const defaults: Template = {
  coverTitle: 'The E-Catalogue', coverSubtitle: 'Jute & Seagrass Collection',
  introduction: 'Explore our published collection by product family.',
  serviceTitle: 'Customisation & special service',
  serviceText: 'Contact our team to discuss materials, sizes, colours and packaging for your project.',
  backTitle: "Let's create together", backText: 'Contact our team to discuss the products and specifications for your project.',
  backContactLine: 'GBL Jute · Product enquiries', backLinkLabel: 'Contact us',
  selectedCategories: categories.map(([slug]) => slug), accentColor: '#223b33',
};
export function CataloguePdfSettings({ settings }: { settings?: AppSettings }) {
  const [template, setTemplate] = useState<Template>(defaults);
  const [save, { isLoading }] = useUpdateCataloguePdfTemplateMutation();
  useEffect(() => { if (settings) setTemplate({ ...defaults, ...settings.cataloguePdfTemplate }); }, [settings]);
  const set = (key: keyof Template, value: string | string[]) => setTemplate(old => ({ ...old, [key]: value }));
  return <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
    <h3 className="text-lg font-semibold">Legacy catalogue PDF template</h3>
    <p className="text-sm text-slate-500">These fields control the existing legacy PDF and staff PDF. The editorial template above controls the public book and new PDF export.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {([['coverTitle','Cover title'],['coverSubtitle','Cover subtitle'],['serviceTitle','Service heading'],['accentColor','Accent colour']] as const).map(([key,label]) => <label key={key} className="text-sm">{label}<input className="mt-1 w-full rounded border p-2" type={key === 'accentColor' ? 'color' : 'text'} value={template[key]} onChange={event => set(key,event.target.value)} /></label>)}
    </div>
    {([['introduction','Category introduction'],['serviceText','Special service description']] as const).map(([key,label]) => <label key={key} className="block text-sm">{label}<textarea className="mt-1 min-h-28 w-full rounded border p-2" value={template[key]} onChange={event => set(key,event.target.value)} /></label>)}
    <div className="border-t pt-4"><h4 className="mb-3 font-semibold">Back page</h4><div className="grid gap-4 sm:grid-cols-2">{([['backTitle','Back page title'],['backContactLine','Contact line'],['backLinkLabel','Contact button label']] as const).map(([key,label]) => <label key={key} className="text-sm">{label}<input className="mt-1 w-full rounded border p-2" value={template[key]} onChange={event => set(key,event.target.value)} /></label>)}</div><label className="mt-4 block text-sm">Back page text<textarea className="mt-1 min-h-28 w-full rounded border p-2" value={template.backText} onChange={event => set('backText',event.target.value)} /></label></div>
    <fieldset><legend className="text-sm font-medium">Categories on full catalogue cover</legend><div className="mt-2 flex flex-wrap gap-4">{categories.map(([slug,label]) => <label key={slug} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={template.selectedCategories.includes(slug)} onChange={event => set('selectedCategories', event.target.checked ? [...template.selectedCategories,slug] : template.selectedCategories.filter(item => item !== slug))} />{label}</label>)}</div></fieldset>
    <div className="flex flex-wrap gap-3"><button type="button" className="btn-primary" disabled={isLoading || template.selectedCategories.length === 0} onClick={async () => { try { await save(template).unwrap(); toast.success('Catalogue PDF template saved'); } catch (error) { toast.error(getErrorMessage(error, 'Could not save PDF template')); } }}>Save legacy PDF template</button><a href={`${API_BASE_URL}/catalogue/pdf`} target="_blank" rel="noopener noreferrer" className="rounded border px-4 py-2 text-sm">Preview legacy PDF</a></div>
  </section>;
}
