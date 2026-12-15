'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { CatalogueSelect } from './CatalogueSelect';
import type { CatalogueResult } from '@/lib/familyCatalogue';
import { catalogueText, type CatalogueCopyKey } from '@/i18n/catalogue';
import type { Language } from '@/types';

type Props = { query: string; result: CatalogueResult; language: Language };
const filterKeys = ['search','attribute','value','material','weave','color','shape','maxMoq','maxLeadTime','minWidth','maxWidth','minWeight','maxWeight','minGsm','maxGsm','customizable','available'];
export function CatalogueFilters({ query, result, language }: Props) {
  const text = (key: CatalogueCopyKey) => catalogueText(language, key);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(new URLSearchParams(query).get('search') ?? '');
  const [values, setValues] = useState<Record<string,string>>(() => Object.fromEntries(new URLSearchParams(query)));
  useEffect(() => { const params = new URLSearchParams(query); setValues(Object.fromEntries(params)); setSearch(params.get('search') ?? ''); }, [query]);
  const update = useCallback((key: string, value: string) => {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setValues(Object.fromEntries(next));
    router.replace('/catalogue?' + next.toString(), { scroll: false });
  }, [query, router]);
  useEffect(() => {
    if (search === (new URLSearchParams(query).get('search') ?? '')) return;
    const timer = window.setTimeout(() => update('search', search.trim()), 350);
    return () => window.clearTimeout(timer);
  // query captures the current URL; search changes trigger the debounce.
  }, [search, query, update]);
  const field = (key: string, label: string, type = 'text') => <label key={key} className="text-sm">{label}<input type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined} value={values[key] ?? ''} onChange={event => setValues(old => ({ ...old, [key]: event.target.value }))} onBlur={event => update(key, event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); update(key, event.currentTarget.value); } }} className="mt-1 w-full rounded border border-[#d8d4c9] p-2" /></label>;
  return <>
    <div className="flex items-center gap-1">
      <CatalogueSelect name="sort" label={text('sort')} labelClassName="sr-only lg:not-sr-only" initialValue={values.sort ?? 'name'} options={[{value:'name',label:text('name')},{value:'newest',label:text('newest')}]} onChange={value => update('sort', value)} />
      <button type="button" onClick={() => setOpen(true)} aria-label={text('openFilters')} aria-expanded={open} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#223b33]/30 text-[#223b33] transition-colors hover:bg-[#223b33] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#223b33]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path d="M4 6h16M7 12h10m-7 6h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      </button>
    </div>
    <Dialog open={open} onClose={setOpen} className="relative z-50">
      <div className="fixed inset-0 bg-black/40" aria-hidden="true" />
      <div className="fixed inset-0 flex justify-end">
        <DialogPanel className="h-full w-full max-w-md overflow-y-auto bg-[#faf8f3] p-6 shadow-xl">
          <div className="mb-5 flex items-center justify-between"><DialogTitle className="font-display text-2xl">{text('filters')}</DialogTitle><button type="button" onClick={() => setOpen(false)} className="rounded border px-3 py-1" aria-label={text('close')}>✕</button></div>
          <div className="grid gap-4">
            <label className="text-sm">{text('searchNameSku')}<input value={search} onChange={event => setSearch(event.target.value)} className="mt-1 w-full rounded border border-[#d8d4c9] p-2" /></label>
            {(['material','weave','color','shape'] as const).map(key => <CatalogueSelect key={key} name={key} label={text(key)} initialValue={values[key] ?? ''} options={[{value:'',label:text('all')},...(result.facets?.[key] ?? []).map(value => ({value,label:value}))]} onChange={value => update(key,value)} />)}
            <CatalogueSelect name="attribute" label={text('attribute')} initialValue={values.attribute ?? ''} options={[{value:'',label:'—'},...result.fields.map(value => ({value:value.key,label:value.label}))]} onChange={value => update('attribute',value)} />
            {field('value',text('value'))}
            {([['maxMoq','maximumMoq'],['maxLeadTime','maximumLeadTime'],['minWidth','minimumWidth'],['maxWidth','maximumWidth'],['minWeight','minimumWeight'],['maxWeight','maximumWeight'],['minGsm','minimumGsm'],['maxGsm','maximumGsm']] as const).map(([key,label]) => field(key,text(label),'number'))}
            {(['customizable','available'] as const).map(key => <label key={key} className="flex gap-2 text-sm"><input type="checkbox" checked={values[key] === 'true'} onChange={event => update(key,event.target.checked?'true':'')} />{key === 'customizable' ? text('customizable') : text('inStock')}</label>)}
            <button type="button" onClick={() => { const next = new URLSearchParams(query); filterKeys.forEach(key => next.delete(key)); next.delete('page'); router.replace('/catalogue?' + next.toString(), {scroll:false}); }} className="text-sm underline">{text('clearFilters')}</button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  </>;
}
