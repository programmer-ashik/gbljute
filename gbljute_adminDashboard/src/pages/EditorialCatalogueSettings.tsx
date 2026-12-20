import { useEffect, useState, type ChangeEvent } from 'react';
import { toast } from 'react-toastify';
import { API_BASE_URL, getAccessToken } from '@/utils';
import { ImageGuideNote } from '@/components/media/ImageGuideNote';
import type { ImageGuideKey } from '@/config/imageGuides';
import { convertImageToWebp } from '@/components/media/convertImageToWebp';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { HeadlessSelect } from '@/components/ui/HeadlessSelect';

type Config = {
  cover: { yearLabel:string; mainTitle:string; subtitle:string; heroImage:string; leftDecorImage:string; rightDecorImage:string; footerBrand:string; footerEmail:string; footerAddress:string };
  overview: { blocks: { titleHighlight:string; titleRest:string; description:string; image:string; bgVariant:'cream'|'sand' }[] };
  reader: { collectionImage:string; overviewImage:string; backgroundImage:string; backgroundColor:string; pageColor:string; textColor:string; textSize:number; fontFamily:'serif'|'sans'|'mono'; header:string; footer:string; overlays:{page:string;text:string;x:number;y:number;size:number;bold:boolean}[]; productsPerPage:1|2|4; groupVariants:boolean; showAddToQuote:boolean; logoImage:string };
  contactPage: { title:string; subtitle:string; email:string; phone:string; website:string; address:string; secondaryInfo:string; bannerImage:string };
};
type Hero = { title:string; subtitle:string; description:string; imageUrl:string; enabled:boolean };
type Category = { _id:string; name:string; parentCategory?:string|null; heroSection?:Hero };
const fields = (names: [string,string][], values: Record<string,string | boolean>, change:(key:string,value:string)=>void) => names.map(([key,label]) => <label key={key} className="text-sm">{label}<input className="mt-1 w-full rounded border p-2" value={String(values[key] || '')} onChange={e => change(key,e.target.value)} /></label>);

export function TemplateImageField({ label, value, onChange, guide }: { label:string; value:string; onChange:(value:string)=>void; guide?: ImageGuideKey }) {
  const [uploading, setUploading] = useState(false);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const webp = await convertImageToWebp(file);
      const body = new FormData();
      body.append('image', webp, `${file.name.replace(/\.[^.]+$/, '') || 'template-image'}.webp`);
      const response = await fetch(`${API_BASE_URL}/catalogue/template-images`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getAccessToken() || ''}` },
        body,
      });
      const payload = await response.json().catch(() => ({})) as {
        data?: { url?: string };
        message?: string;
      };
      if (!response.ok) throw new Error(payload.message || 'Image upload failed.');
      if (!payload.data?.url) throw new Error('The server did not return the uploaded image.');
      onChange(payload.data.url);
      toast.success(`${label} uploaded as WebP to the database.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not upload image.');
    } finally {
      input.value = '';
      setUploading(false);
    }
  };

  return <div className="text-sm">
    <label className="block">{label}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="mt-1 block w-full rounded border p-2" disabled={uploading} onChange={upload} /></label>
    {guide && <ImageGuideNote guide={guide} className="mt-2" />}
    {uploading && <p role="status" className="mt-1 text-xs text-slate-500">Converting and saving WebP image…</p>}
    {value && <div className="mt-2 flex items-center gap-3"><img src={value} alt={`${label} preview`} className="h-20 w-20 rounded border object-cover" /><button type="button" className="text-sm text-red-700 underline" onClick={() => onChange('')}>Remove image</button></div>}
  </div>;
}

export function EditorialCatalogueSettings() {
  const [config,setConfig] = useState<Config>();
  const [categories,setCategories] = useState<Category[]>([]);
  const [hero,setHero] = useState<Hero>({title:'',subtitle:'',description:'',imageUrl:'',enabled:true});
  const [selected,setSelected] = useState('');
  const [saving,setSaving] = useState(false);
  const [tab,setTab] = useState<'cover'|'overview'|'back'|'hero'>('cover');
  const headers = () => ({ 'Content-Type':'application/json', Authorization:`Bearer ${getAccessToken() || ''}` });
  useEffect(() => {
    fetch(`${API_BASE_URL}/catalogue/config`,{headers:headers()}).then(r => r.json()).then(payload => setConfig({
      ...payload,
      reader: { collectionImage:'', overviewImage:'', backgroundImage:'', backgroundColor:'#fbf9f5', pageColor:'#f4efe6', textColor:'#000000', textSize:12, fontFamily:'serif', header:'', footer:'', overlays:[], productsPerPage:1, groupVariants:false, showAddToQuote:false, logoImage:'', ...payload.reader },
    })).catch(() => toast.error('Could not load catalogue settings'));
    fetch(`${API_BASE_URL}/categories?limit=200&includeInactive=true`,{headers:headers()}).then(r => r.json()).then(payload => setCategories(payload.data?.data || [])).catch(() => toast.error('Could not load categories'));
  }, []);
  const update = (section:'cover'|'contactPage',key:string,value:string | number) => setConfig(old => old && ({...old,[section]:{...old[section],[key]:value}}));
  const send = async (url:string,method:string,body:unknown) => { const response = await fetch(url,{method,headers:headers(),body:JSON.stringify(body)}); if(!response.ok) throw new Error((await response.json().catch(()=>({message:'Save failed'}))).message || 'Save failed'); return response.json(); };
  const saveConfig = async () => { if(!config)return; setSaving(true);try { const response=await fetch(`${API_BASE_URL}/catalogue/config`,{cache:'no-store'});if(!response.ok)throw new Error('Could not refresh catalogue settings');const latest=await response.json() as Config;await send(`${API_BASE_URL}/catalogue/config`,'PUT',{...config,reader:latest.reader});toast.success('Catalogue template saved'); } catch(error) { toast.error(String(error)); } finally {setSaving(false);} };
  const saveHero = async () => { if(!selected)return;setSaving(true);try { await send(`${API_BASE_URL}/categories/${selected}/hero`,'PATCH',hero);setCategories(rows => rows.map(row => row._id===selected?{...row,heroSection:hero}:row));toast.success('Subcategory hero saved'); } catch(error) {toast.error(String(error));}finally{setSaving(false);} };
  if(!config)return <p>Loading editorial catalogue settings…</p>;
  return <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><div><h3 className="text-lg font-semibold">Editorial catalogue template</h3><p className="text-sm text-slate-500">Upload template images here. They are converted to WebP and stored in the application database; these uploads do not use Cloudinary.</p></div>
    <Tabs label="Editorial template sections" sticky={false} value={tab} onChange={setTab} tabs={[{id:'cover',label:'Cover'},{id:'overview',label:'Overview',count:config.overview.blocks.length},{id:'back',label:'Contact / back page'},{id:'hero',label:'Subcategory hero'}]} />
    <TabPanel id="editorial-cover" active={tab==='cover'}><fieldset><legend className="font-semibold">Cover</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">{fields([['yearLabel','Year / season'],['mainTitle','Main title'],['subtitle','Subtitle'],['footerBrand','Footer brand'],['footerEmail','Footer email'],['footerAddress','Footer address']],config.cover,(key,value)=>update('cover',key,value))}<TemplateImageField label="Main cover image" guide="bookPageImage" value={config.cover.heroImage} onChange={value=>update('cover','heroImage',value)} /></div></fieldset></TabPanel>
    <TabPanel id="editorial-overview" active={tab==='overview'}><fieldset><legend className="font-semibold">Overview blocks (up to four)</legend><p className="text-xs text-slate-500">Edit the overview image in Book view editor. When empty, the overview uses the first four published categories.</p>{config.overview.blocks.map((block,index)=><div key={index} className="mt-3 grid gap-2 rounded border p-3 sm:grid-cols-2">{fields([['titleHighlight','Green title'],['titleRest','Dark title'],['description','Description']],block,(key,value)=>setConfig(old=>old && ({...old,overview:{blocks:old.overview.blocks.map((entry,i)=>i===index?{...entry,[key]:value}:entry)}})))}<div className="text-sm"><span aria-hidden="true">Background</span><div className="mt-1"><HeadlessSelect aria-label={`Block ${index+1} background`} value={block.bgVariant} onChange={value=>setConfig(old=>old && ({...old,overview:{blocks:old.overview.blocks.map((entry,i)=>i===index?{...entry,bgVariant:value as 'cream'|'sand'}:entry)}}))} options={[{value:'cream',label:'Cream'},{value:'sand',label:'Sand'}]} /></div></div><button type="button" className="btn-secondary" onClick={()=>setConfig(old=>old && ({...old,overview:{blocks:old.overview.blocks.filter((_,i)=>i!==index)}}))}>Remove block</button></div>)}<button type="button" className="btn-secondary mt-3" disabled={config.overview.blocks.length>=4} onClick={()=>setConfig(old=>old && ({...old,overview:{blocks:[...old.overview.blocks,{titleHighlight:'',titleRest:'',description:'',image:'',bgVariant:'cream'}]}}))}>Add overview block</button></fieldset></TabPanel>
    <TabPanel id="editorial-back" active={tab==='back'}><fieldset><legend className="font-semibold">Contact / back page</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">{fields([['title','Headline'],['subtitle','Message'],['email','Email'],['phone','Phone / WhatsApp'],['website','Website'],['address','Office address'],['secondaryInfo','Export / port notes']],config.contactPage,(key,value)=>update('contactPage',key,value))}<TemplateImageField label="Banner image" guide="bookContactBanner" value={config.contactPage.bannerImage} onChange={value=>update('contactPage','bannerImage',value)} /></div></fieldset></TabPanel>
    <TabPanel id="editorial-hero" active={tab==='hero'}><fieldset><legend className="font-semibold">Subcategory hero</legend><div className="block text-sm"><span aria-hidden="true">Subcategory</span><div className="mt-1"><HeadlessSelect aria-label="Subcategory" placeholder="Choose a subcategory" value={selected} onChange={id=>{setSelected(id);const row=categories.find(item=>item._id===id);setHero(row?.heroSection || {title:'',subtitle:'',description:'',imageUrl:row?.heroSection?.imageUrl || '',enabled:true});}} options={categories.filter(row=>row.parentCategory).map(row=>({value:row._id,label:row.name}))} /></div></div>{selected && <><div className="mt-3 grid gap-3 sm:grid-cols-2">{fields([['title','Hero title'],['subtitle','Subtitle / tag'],['description','Summary']],hero,(key,value)=>setHero(old=>({...old,[key]:value}))) }<TemplateImageField label="Hero image" guide="bookPageImage" value={hero.imageUrl} onChange={value=>setHero(old=>({...old,imageUrl:value}))} /></div><label className="mt-3 flex gap-2 text-sm"><input type="checkbox" checked={hero.enabled} onChange={e=>setHero(old=>({...old,enabled:e.target.checked}))} />Show hero page</label><button type="button" className="btn-primary mt-3" disabled={saving} onClick={saveHero}>Save hero</button></>}</fieldset></TabPanel>
    {tab!=='hero' && <button type="button" className="btn-primary" disabled={saving} onClick={saveConfig}>Save editorial template</button>}
    <a className="inline-block rounded border px-4 py-2 text-sm" href={`${API_BASE_URL}/catalogue/export-pdf`} target="_blank" rel="noopener noreferrer">Preview editorial PDF</a>
  </section>;
}
