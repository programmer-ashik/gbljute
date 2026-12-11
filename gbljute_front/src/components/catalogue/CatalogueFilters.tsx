'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { CatalogueSelect } from './CatalogueSelect';
import type { CatalogueResult } from '@/lib/familyCatalogue';

type Props = { query: string; result: CatalogueResult; es: boolean };
const filterKeys = ['search','attribute','value','material','weave','color','shape','maxMoq','maxLeadTime','minWidth','maxWidth','minWeight','maxWeight','minGsm','maxGsm','customizable','available'];
export function CatalogueFilters({ query, result, es }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(new URLSearchParams(query).get('search') ?? '');
  const [values, setValues] = useState<Record<string,string>>(() => Object.fromEntries(new URLSearchParams(query)));
  useEffect(() => { const params = new URLSearchParams(query); setValues(Object.fromEntries(params)); setSearch(params.get('search') ?? ''); }, [query]);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setValues(Object.fromEntries(next));
    router.replace('/catalogue?' + next.toString(), { scroll: false });
  };
  useEffect(() => {
    if (search === (new URLSearchParams(query).get('search') ?? '')) return;
    const timer = window.setTimeout(() => update('search', search.trim()), 350);
    return () => window.clearTimeout(timer);
  // query captures the current URL; search changes trigger the debounce.
  }, [search, query]);
  const field = (key: string, label: string, type = 'text') => <label key={key} className="text-sm">{label}<input type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined} value={values[key] ?? ''} onChange={event => setValues(old => ({ ...old, [key]: event.target.value }))} onBlur={event => update(key, event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); update(key, event.currentTarget.value); } }} className="mt-1 w-full rounded border border-[#d8d4c9] p-2" /></label>;
  return <>
    <div className="flex items-center gap-3">
      <CatalogueSelect name="sort" label={es ? 'Ordenar' : 'Sort'} initialValue={values.sort ?? 'name'} options={[{value:'name',label:es?'Nombre':'Name'},{value:'newest',label:es?'Más recientes':'Newest'}]} onChange={value => update('sort', value)} />
      <button type="button" onClick={() => setOpen(true)} aria-label={es ? 'Abrir filtros' : 'Open filters'} className="rounded-full border border-[#223b33] p-3 text-lg leading-none transition hover:bg-[#223b33] hover:text-white">☷</button>
    </div>
    <Dialog open={open} onClose={setOpen} className="relative z-50">
      <div className="fixed inset-0 bg-black/40" aria-hidden="true" />
      <div className="fixed inset-0 flex justify-end">
        <DialogPanel className="h-full w-full max-w-md overflow-y-auto bg-[#faf8f3] p-6 shadow-xl">
          <div className="mb-5 flex items-center justify-between"><DialogTitle className="font-display text-2xl">{es?'Filtros':'Filters'}</DialogTitle><button type="button" onClick={() => setOpen(false)} className="rounded border px-3 py-1" aria-label={es?'Cerrar':'Close'}>✕</button></div>
          <div className="grid gap-4">
            <label className="text-sm">{es?'Buscar nombre o SKU':'Search name or SKU'}<input value={search} onChange={event => setSearch(event.target.value)} className="mt-1 w-full rounded border border-[#d8d4c9] p-2" /></label>
            {(['material','weave','color','shape'] as const).map(key => <CatalogueSelect key={key} name={key} label={key.charAt(0).toUpperCase()+key.slice(1)} initialValue={values[key] ?? ''} options={[{value:'',label:es?'Todos':'All'},...(result.facets?.[key] ?? []).map(value => ({value,label:value}))]} onChange={value => update(key,value)} />)}
            <CatalogueSelect name="attribute" label={es?'Atributo':'Attribute'} initialValue={values.attribute ?? ''} options={[{value:'',label:'—'},...result.fields.map(value => ({value:value.key,label:value.label}))]} onChange={value => update('attribute',value)} />
            {field('value',es?'Valor':'Value')}
            {([['maxMoq','Maximum MOQ'],['maxLeadTime','Maximum lead time (days)'],['minWidth','Minimum width (cm)'],['maxWidth','Maximum width (cm)'],['minWeight','Minimum weight (kg)'],['maxWeight','Maximum weight (kg)'],['minGsm','Minimum GSM'],['maxGsm','Maximum GSM']] as const).map(([key,label]) => field(key,label,'number'))}
            {(['customizable','available'] as const).map(key => <label key={key} className="flex gap-2 text-sm"><input type="checkbox" checked={values[key] === 'true'} onChange={event => update(key,event.target.checked?'true':'')} />{key === 'customizable' ? (es?'Personalizable':'Customizable') : (es?'Con existencias':'In stock')}</label>)}
            <button type="button" onClick={() => { const next = new URLSearchParams(query); filterKeys.forEach(key => next.delete(key)); next.delete('page'); router.replace('/catalogue?' + next.toString(), {scroll:false}); }} className="text-sm underline">{es?'Borrar filtros':'Clear filters'}</button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  </>;
}
