import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { API_BASE_URL, getAccessToken } from '@/utils';
import { TemplateImageField } from './EditorialCatalogueSettings';
import { Card, CardBody, Icon, PageHeader, SkeletonText, buttonClass } from '@/components/ui';

type Overlay = { page:string; text:string; x:number; y:number; size:number; bold:boolean };
type Reader = { collectionImage:string; overviewImage:string; backgroundImage:string; backgroundColor:string; pageColor:string; textColor:string; textSize:number; fontFamily:'serif'|'sans'|'mono'; header:string; footer:string; overlays:Overlay[]; productsPerPage:1|2|4; groupVariants:boolean; showAddToQuote:boolean; logoImage:string };
type Config = { reader: Reader; [key:string]:unknown };
type CategoryCover = { _id:string; slug:string; name:string; image:string; description:string; heroSection:{ title:string; subtitle:string; description:string; imageUrl:string; enabled:boolean } };
type CategoryNode = CategoryCover & { children?:CategoryNode[] };
const flattenCategories = (nodes:CategoryNode[], depth = 0): (CategoryCover & { depth:number })[] =>
  nodes.flatMap(node => [{...node, depth}, ...flattenCategories(node.children || [], depth + 1)]);
const defaults: Reader = { collectionImage:'', overviewImage:'', backgroundImage:'', backgroundColor:'#fbf9f5', pageColor:'#f4efe6', textColor:'#000000', textSize:12, fontFamily:'serif', header:'', footer:'', overlays:[], productsPerPage:1, groupVariants:false, showAddToQuote:false, logoImage:'' };
const coverDefaults = (category:CategoryCover): CategoryCover['heroSection'] => ({
  title: '',
  subtitle: '',
  description: '',
  imageUrl: category.image,
  enabled: true,
});

export function BookViewSettingsPage() {
  const [config,setConfig] = useState<Config>();
  const [categories,setCategories] = useState<(CategoryCover & { depth:number })[]>([]);
  const [selectedCategory,setSelectedCategory] = useState('');
  const [categoryCover,setCategoryCover] = useState<CategoryCover['heroSection']>({ title:'', subtitle:'', description:'', imageUrl:'', enabled:true });
  const [manualPdfUrl,setManualPdfUrl] = useState('');
  const [manualPdfExists,setManualPdfExists] = useState(false);
  const [page,setPage] = useState('cover');
  const [saving,setSaving] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fetch(`${API_BASE_URL}/catalogue/config`).then(async response => { if (!response.ok) throw new Error(); return response.json(); }).then(value => setConfig({ ...value, reader:{...defaults,...value.reader} })).catch(() => toast.error('Could not load book settings'));
    fetch(`${API_BASE_URL}/categories/tree`, {
      headers:{Authorization:`Bearer ${getAccessToken() || ''}`},
    }).then(async response => { if (!response.ok) throw new Error(); return response.json(); }).then(value => setCategories(flattenCategories(value.data || []))).catch(() => toast.error('Could not load categories'));
    fetch(`${API_BASE_URL}/catalogue/manual-pdfs`, {method:'HEAD'}).then(response => {
      setManualPdfExists(response.ok);
      setManualPdfUrl(`${API_BASE_URL}/catalogue/manual-pdfs`);
    }).catch(() => setManualPdfExists(false));
  }, []);
  const update = (patch:Partial<Reader>) => setConfig(old => old && ({...old, reader:{...old.reader,...patch}}));
  const updateOverlay = (index:number, patch:Partial<Overlay>) => setConfig(old => old && ({...old,reader:{...old.reader,overlays:old.reader.overlays.map((entry,i) => i===index ? {...entry,...patch} : entry)}}));
  const addOverlay = () => update({ overlays:[...(config?.reader.overlays || []),{page,text:'New text',x:10,y:20,size:18,bold:false}] });
  const save = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const latestResponse = await fetch(`${API_BASE_URL}/catalogue/config`,{cache:'no-store'});
      if (!latestResponse.ok) throw new Error('Could not refresh catalogue settings');
      const latest = await latestResponse.json() as Config;
      const response = await fetch(`${API_BASE_URL}/catalogue/config`,{method:'PUT',headers:{'Content-Type':'application/json',Authorization:`Bearer ${getAccessToken() || ''}`},body:JSON.stringify({...latest,reader:config.reader})});
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).message || 'Save failed');
      toast.success('Book view settings saved');
    } catch(error) { toast.error(error instanceof Error ? error.message : 'Save failed'); }
    finally { setSaving(false); }
  };
  const chooseCategory = (id:string) => {
    setSelectedCategory(id);
    const category = categories.find(item => item._id === id);
    if (category) {
      setCategoryCover(category.heroSection || coverDefaults(category));
      setManualPdfUrl(`${API_BASE_URL}/catalogue/manual-pdfs/${encodeURIComponent(category.slug)}`);
      fetch(`${API_BASE_URL}/catalogue/manual-pdfs/${encodeURIComponent(category.slug)}`, {method:'HEAD'}).then(response => setManualPdfExists(response.ok)).catch(() => setManualPdfExists(false));
    } else {
      setManualPdfUrl(`${API_BASE_URL}/catalogue/manual-pdfs`);
      fetch(`${API_BASE_URL}/catalogue/manual-pdfs`, {method:'HEAD'}).then(response => setManualPdfExists(response.ok)).catch(() => setManualPdfExists(false));
    }
  };
  const saveCategoryCover = async () => {
    if (!selectedCategory) return;
    setSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/categories/${selectedCategory}/hero`, {
        method:'PATCH',
        headers:{'Content-Type':'application/json',Authorization:`Bearer ${getAccessToken() || ''}`},
        body:JSON.stringify(categoryCover),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).message || 'Could not save category cover');
      setCategories(items => items.map(item => item._id === selectedCategory ? {...item,heroSection:categoryCover} : item));
      toast.success('Category cover saved');
    } catch(error) {
      toast.error(error instanceof Error ? error.message : 'Could not save category cover');
    } finally {
      setSaving(false);
    }
  };
  const uploadManualPdf = async (file?:File, categorySlug?:string) => {
    if (!file) return;
    setSaving(true);
    try {
      const body = new FormData();
      body.append('pdf', file);
      if (categorySlug) body.append('category', categorySlug);
      const response = await fetch(`${API_BASE_URL}/catalogue/manual-pdfs`, {
        method:'POST',
        headers:{Authorization:`Bearer ${getAccessToken() || ''}`},
        body,
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).message || 'Could not upload PDF');
      setManualPdfUrl(categorySlug
        ? `${API_BASE_URL}/catalogue/manual-pdfs/${encodeURIComponent(categorySlug)}`
        : `${API_BASE_URL}/catalogue/manual-pdfs`);
      setManualPdfExists(true);
      toast.success(categorySlug ? 'Category PDF uploaded' : 'Full catalogue PDF uploaded');
    } catch(error) {
      toast.error(error instanceof Error ? error.message : 'Could not upload PDF');
    } finally {
      setSaving(false);
    }
  };
  const deleteManualPdf = async (categorySlug?:string) => {
    setSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/catalogue/manual-pdfs${categorySlug ? `/${encodeURIComponent(categorySlug)}` : ''}`, {
        method:'DELETE',
        headers:{Authorization:`Bearer ${getAccessToken() || ''}`},
      });
      if (!response.ok) throw new Error('Could not remove manual PDF');
      setManualPdfUrl('');
      setManualPdfExists(false);
      toast.success('Manual PDF removed');
    } catch(error) {
      toast.error(error instanceof Error ? error.message : 'Could not remove manual PDF');
    } finally {
      setSaving(false);
    }
  };
  if (!config) return <div className='space-y-6'><PageHeader title='Book view editor' breadcrumbs={[{ label: 'Documents' }, { label: 'Book view editor' }]} /><Card><CardBody><SkeletonText lines={8} /></CardBody></Card></div>;
  const reader = config.reader;
  const publicSiteUrl = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.replace(/\/$/, '') || window.location.origin;
  const visible = reader.overlays.map((item,index) => ({item,index})).filter(({item}) => item.page===page);
  const color = (label:string, key:'backgroundColor'|'pageColor'|'textColor') => <label className='text-sm'>{label}<input type='color' className='mt-1 block h-10 w-full rounded border p-1' value={reader[key]} onChange={event => update({[key]:event.target.value})} /></label>;
  return <div className='space-y-6'>
    <PageHeader
      title='Book view editor'
      description='Controls the live catalogue book. Drag text inside the preview, then save.'
      breadcrumbs={[{ label: 'Documents' }, { label: 'Book view editor' }]}
      actions={<a className={buttonClass('secondary')} href={`${publicSiteUrl}/catalogue/book`} target='_blank' rel='noopener noreferrer'><Icon name='externalLink' size={16} />Open live book</a>}
    />
    <section aria-label='Book view settings' className='surface-card space-y-6 p-6'>
    <fieldset className='space-y-4 rounded-lg border border-slate-200 p-4'><legend className='px-1 font-semibold'>Book page customization</legend><p className='text-sm text-slate-500'>These inputs control the style of each book page in the reader.</p>
      <div className='grid gap-4 sm:grid-cols-2'>{color('Book page background colour','pageColor')}{color('Book page text colour','textColor')}</div>
      <TemplateImageField label='Book page background image' guide='bookPageBackground' value={reader.collectionImage} onChange={value => update({collectionImage:value})} />
      <div className='grid gap-4 sm:grid-cols-2'><label className='text-sm'>Book page text size ({reader.textSize}px)<input type='range' min='10' max='24' className='mt-2 w-full' value={reader.textSize} onChange={event => update({textSize:Number(event.target.value)})} /></label><label className='text-sm'>Book page font<select className='mt-1 w-full rounded border p-2' value={reader.fontFamily} onChange={event => update({fontFamily:event.target.value as Reader['fontFamily']})}><option value='serif'>Serif</option><option value='sans'>Sans serif</option><option value='mono'>Monospace</option></select></label></div>
    </fieldset>
    <fieldset className='space-y-4 rounded-lg border border-slate-200 p-4'><legend className='px-1 font-semibold'>Header logo</legend><p className='text-sm text-slate-500'>Shown at the top left of product pages in the book and PDF. Without a logo, the brand name is shown as text.</p><TemplateImageField label='Logo' guide='bookLogo' value={reader.logoImage} onChange={value => update({logoImage:value})} /></fieldset>
    <fieldset className='space-y-4 rounded-lg border border-slate-200 p-4'><legend className='px-1 font-semibold'>Product pages</legend><p className='text-sm text-slate-500'>Choose how many products each book page shows, whether a product's variants share one page, and whether buyers can add products to a quotation.</p>
      <div className='grid gap-4 sm:grid-cols-2'><label className='text-sm'>Products per page<select className='mt-1 w-full rounded border p-2' value={reader.productsPerPage} onChange={event => update({productsPerPage:Number(event.target.value) as Reader['productsPerPage']})}><option value='1'>1 – large feature page</option><option value='2'>2 – stacked</option><option value='4'>4 – grid</option></select></label><label className='flex items-start gap-2 pt-6 text-sm'><input type='checkbox' className='mt-1' checked={reader.groupVariants} onChange={event => update({groupVariants:event.target.checked})} /><span>Group variants<span className='block text-xs text-slate-500'>One entry per product, with its variants (SKU, size, colour) listed in a table, in place of one entry per variant.</span></span></label></div>
      <label className='flex items-start gap-2 text-sm'><input type='checkbox' className='mt-1' checked={reader.showAddToQuote} onChange={event => update({showAddToQuote:event.target.checked})} /><span>Show “Add to quotation” button<span className='block text-xs text-slate-500'>Buyers can add a product to their quotation list (BOQ) straight from the book. Hidden when quotations are turned off for the shop.</span></span></label>
    </fieldset>
    <fieldset className='space-y-4 rounded-lg border border-slate-200 p-4'><legend className='px-1 font-semibold'>Background around the book</legend>{color('Background colour','backgroundColor')}<TemplateImageField label='Background image' guide='bookScreenBackground' value={reader.backgroundImage} onChange={value => update({backgroundImage:value})} /></fieldset>
    <fieldset className='space-y-4 rounded-lg border border-slate-200 p-4'><legend className='px-1 font-semibold'>Overview page image</legend><p className='text-sm text-slate-500'>This image appears inside the overview page. It does not change the page or surrounding background.</p><TemplateImageField label='Overview image' guide='bookPageImage' value={reader.overviewImage} onChange={value => update({overviewImage:value})} /></fieldset>
    <fieldset className='space-y-4 rounded-lg border border-slate-200 p-4'><legend className='px-1 font-semibold'>Category cover templates</legend><p className='text-sm text-slate-500'>Upload the cover image used by the book and category PDF for each main category.</p><label className='block text-sm'>Category<select className='mt-1 w-full rounded border p-2' value={selectedCategory} onChange={event => chooseCategory(event.target.value)}><option value=''>Choose a category</option>{categories.filter(category => category.depth === 0).map(category => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>{selectedCategory && <><div className='grid gap-4 sm:grid-cols-2'><label className='text-sm'>Cover title<input className='mt-1 w-full rounded border p-2' value={categoryCover.title} onChange={event => setCategoryCover(old => ({...old,title:event.target.value}))} /></label><label className='text-sm'>Cover subtitle<input className='mt-1 w-full rounded border p-2' value={categoryCover.subtitle} onChange={event => setCategoryCover(old => ({...old,subtitle:event.target.value}))} /></label><label className='text-sm sm:col-span-2'>Description<textarea className='mt-1 w-full rounded border p-2' value={categoryCover.description} onChange={event => setCategoryCover(old => ({...old,description:event.target.value}))} /></label><TemplateImageField label='Category cover image' guide='bookPageImage' value={categoryCover.imageUrl} onChange={value => setCategoryCover(old => ({...old,imageUrl:value}))} /></div><label className='flex items-center gap-2 text-sm'><input type='checkbox' checked={categoryCover.enabled} onChange={event => setCategoryCover(old => ({...old,enabled:event.target.checked}))} />Show category cover page</label><button type='button' className='btn-primary' disabled={saving} onClick={saveCategoryCover}>{saving?'Saving…':'Save category cover'}</button></>}</fieldset>
    <fieldset className='space-y-4 rounded-lg border border-slate-200 p-4'><legend className='px-1 font-semibold'>Manual catalogue PDFs</legend><p className='text-sm text-slate-500'>Upload a ready-made PDF for the full catalogue or the selected parent category. A manual PDF replaces generated PDF downloads.</p><label className='block text-sm'>Full catalogue PDF<input type='file' accept='application/pdf,.pdf' className='mt-1 block w-full rounded border p-2' disabled={saving} onChange={event => uploadManualPdf(event.currentTarget.files?.[0])} /></label><label className='block text-sm'>Selected category PDF<input type='file' accept='application/pdf,.pdf' className='mt-1 block w-full rounded border p-2' disabled={saving || !selectedCategory} onChange={event => uploadManualPdf(event.currentTarget.files?.[0],categories.find(item => item._id === selectedCategory)?.slug)} /></label>{manualPdfExists && manualPdfUrl && <div className='flex flex-wrap gap-3'><a href={manualPdfUrl} target='_blank' rel='noreferrer' className='btn-secondary'>Preview uploaded PDF</a><button type='button' className='text-sm text-red-700 underline' disabled={saving} onClick={() => deleteManualPdf(selectedCategory ? categories.find(item => item._id === selectedCategory)?.slug : undefined)}>Remove uploaded PDF</button></div>}</fieldset>
    <div className='grid gap-4 sm:grid-cols-2'><label className='text-sm'>Header on every page<input className='mt-1 w-full rounded border p-2' maxLength={1000} value={reader.header} onChange={event => update({header:event.target.value})} /></label><label className='text-sm'>Footer on every page<input className='mt-1 w-full rounded border p-2' maxLength={1000} value={reader.footer} onChange={event => update({footer:event.target.value})} /></label></div>
    <div className='grid gap-3 sm:grid-cols-2'><label className='block text-sm'>Edit page or page type<select className='mt-1 block w-full rounded border p-2' value={page.startsWith('page:')?'numbered':page} onChange={event => setPage(event.target.value==='numbered'?'page:1':event.target.value)}><option value='cover'>Cover</option><option value='overview'>Overview</option>{categories.map(category => <option key={`hero:${category.slug}`} value={`hero:${category.slug}`}>{category.name} hero</option>)}{categories.map(category => <option key={`products:${category.slug}`} value={`products:${category.slug}`}>{category.name} product pages</option>)}<option value='back'>Back cover</option><option value='numbered'>Specific page number</option></select></label>{page.startsWith('page:') && <label className='text-sm'>Page number (cover is 0)<input type='number' min='0' max='500' className='mt-1 w-full rounded border p-2' value={Number(page.slice(5))} onChange={event => setPage(`page:${Math.max(0,Math.min(500,Number(event.target.value)))}`)} /></label>}</div>
    <div className='rounded-lg border p-6' style={{backgroundColor:reader.backgroundColor,backgroundImage:reader.backgroundImage?`url("${reader.backgroundImage}")`:undefined,backgroundSize:'cover',backgroundPosition:'center'}}><div ref={canvas} className='relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded border shadow' style={{backgroundColor:reader.pageColor,backgroundImage:reader.collectionImage?`linear-gradient(color-mix(in srgb, ${reader.pageColor} 18%, transparent), color-mix(in srgb, ${reader.pageColor} 18%, transparent)), url("${reader.collectionImage}")`:undefined,backgroundSize:'cover',color:reader.textColor,fontFamily:reader.fontFamily==='serif'?'Georgia, serif':reader.fontFamily==='mono'?'monospace':'Arial, sans-serif'}}>
      <div className='absolute left-[6%] right-[6%] top-[2%] text-center text-xs font-semibold'>{reader.header}</div><div className='absolute bottom-[2%] left-[6%] right-[6%] text-center text-xs'>{reader.footer}</div>
      {page==='overview' && reader.overviewImage ? <img className='absolute left-[8%] top-[22%] h-[54%] w-[38%] object-cover' src={reader.overviewImage} alt='Overview image preview' /> : <div className='absolute left-[8%] top-[12%] text-xs opacity-40'>Existing catalogue content appears here on the live page</div>}
      {visible.map(({item,index}) => <div key={index} role='button' tabIndex={0} aria-label={`Drag ${item.text}`} className='absolute max-w-[90%] cursor-move touch-none whitespace-pre-wrap break-words outline-offset-2 focus:outline' style={{left:`${item.x}%`,top:`${item.y}%`,fontSize:`${item.size}px`,fontWeight:item.bold?700:400}} onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={event => { if (!event.currentTarget.hasPointerCapture(event.pointerId) || !canvas.current) return; const rect=canvas.current.getBoundingClientRect(); updateOverlay(index,{x:Math.max(0,Math.min(100,Math.round((event.clientX-rect.left)/rect.width*100))),y:Math.max(0,Math.min(100,Math.round((event.clientY-rect.top)/rect.height*100)))}); }}>{item.text}</div>)}
    </div></div>
    <button type='button' className='btn-secondary' disabled={reader.overlays.length>=100} onClick={addOverlay}>Add text to this page</button>
    {visible.map(({item,index}) => <div key={index} className='grid gap-3 rounded border p-3 sm:grid-cols-[1fr_auto_auto_auto]'><label className='text-sm'>Text<textarea className='mt-1 w-full rounded border p-2' maxLength={1000} value={item.text} onChange={event => updateOverlay(index,{text:event.target.value})} /></label><label className='text-sm'>Size<input type='number' min='8' max='48' className='mt-1 block w-20 rounded border p-2' value={item.size} onChange={event => updateOverlay(index,{size:Number(event.target.value)})} /></label><label className='flex items-center gap-2 text-sm'><input type='checkbox' checked={item.bold} onChange={event => updateOverlay(index,{bold:event.target.checked})} />Bold</label><button type='button' className='text-sm text-red-700 underline' onClick={() => update({overlays:reader.overlays.filter((_,i)=>i!==index)})}>Remove</button></div>)}
    <div className='flex flex-wrap gap-3'><button type='button' className='btn-primary' disabled={saving} onClick={save}>{saving?'Saving…':'Save book view'}</button><a className='btn-secondary' href={`${publicSiteUrl}/catalogue/book`} target='_blank' rel='noopener noreferrer'>Open live book</a></div>
    </section>
  </div>;
}
