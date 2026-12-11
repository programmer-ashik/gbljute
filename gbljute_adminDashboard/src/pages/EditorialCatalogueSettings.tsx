import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { API_BASE_URL, getAccessToken } from '@/utils';

type Config = {
  cover: { yearLabel:string; mainTitle:string; subtitle:string; heroImage:string; leftDecorImage:string; rightDecorImage:string; footerBrand:string; footerEmail:string; footerAddress:string };
  overview: { blocks: { titleHighlight:string; titleRest:string; description:string; image:string; bgVariant:'cream'|'sand' }[] };
  contactPage: { title:string; subtitle:string; email:string; phone:string; website:string; address:string; secondaryInfo:string; bannerImage:string };
};
type Hero = { title:string; subtitle:string; description:string; imageUrl:string; enabled:boolean };
type Category = { _id:string; name:string; parentCategory?:string|null; heroSection?:Hero };
const fields = (names: [string,string][], values: Record<string,string | boolean>, change:(key:string,value:string)=>void) => names.map(([key,label]) => <label key={key} className="text-sm">{label}<input className="mt-1 w-full rounded border p-2" value={String(values[key] || '')} onChange={e => change(key,e.target.value)} /></label>);
export function EditorialCatalogueSettings() {
  const [config,setConfig] = useState<Config>();
  const [categories,setCategories] = useState<Category[]>([]);
  const [hero,setHero] = useState<Hero>({title:'',subtitle:'',description:'',imageUrl:'',enabled:true});
  const [selected,setSelected] = useState('');
  const [saving,setSaving] = useState(false);
  const headers = () => ({ 'Content-Type':'application/json', Authorization:`Bearer ${getAccessToken() || ''}` });
  useEffect(() => {
    fetch(`${API_BASE_URL}/catalogue/config`,{headers:headers()}).then(r => r.json()).then(setConfig).catch(() => toast.error('Could not load catalogue settings'));
    fetch(`${API_BASE_URL}/categories?limit=200&includeInactive=true`,{headers:headers()}).then(r => r.json()).then(payload => setCategories(payload.data?.data || [])).catch(() => toast.error('Could not load categories'));
  }, []);
  const update = (section:'cover'|'contactPage',key:string,value:string) => setConfig(old => old && ({...old,[section]:{...old[section],[key]:value}}));
  const send = async (url:string,method:string,body:unknown) => { const response = await fetch(url,{method,headers:headers(),body:JSON.stringify(body)}); if(!response.ok) throw new Error((await response.json().catch(()=>({message:'Save failed'}))).message || 'Save failed'); return response.json(); };
  const saveConfig = async () => { if(!config)return; setSaving(true);try { await send(`${API_BASE_URL}/catalogue/config`,'PUT',config);toast.success('Catalogue template saved'); } catch(error) { toast.error(String(error)); } finally {setSaving(false);} };
  const saveHero = async () => { if(!selected)return;setSaving(true);try { await send(`${API_BASE_URL}/categories/${selected}/hero`,'PATCH',hero);setCategories(rows => rows.map(row => row._id===selected?{...row,heroSection:hero}:row));toast.success('Subcategory hero saved'); } catch(error) {toast.error(String(error));}finally{setSaving(false);} };
  if(!config)return <p>Loading editorial catalogue settings…</p>;
  return <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><div><h3 className="text-lg font-semibold">Editorial catalogue template</h3><p className="text-sm text-slate-500">The book and downloadable PDF use these cover, overview, category and contact settings. HTTPS image URLs are optional.</p></div>
    <fieldset><legend className="font-semibold">Cover</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">{fields([['yearLabel','Year / season'],['mainTitle','Main title'],['subtitle','Subtitle'],['heroImage','Main image URL'],['leftDecorImage','Left image URL'],['rightDecorImage','Right image URL'],['footerBrand','Footer brand'],['footerEmail','Footer email'],['footerAddress','Footer address']],config.cover,(key,value)=>update('cover',key,value))}</div></fieldset>
    <fieldset><legend className="font-semibold">Overview blocks (up to four)</legend><p className="text-xs text-slate-500">When empty, the overview uses the first four published categories.</p>{config.overview.blocks.map((block,index)=><div key={index} className="mt-3 grid gap-2 rounded border p-3 sm:grid-cols-2">{fields([['titleHighlight','Green title'],['titleRest','Dark title'],['description','Description'],['image','Image URL']],block,(key,value)=>setConfig(old=>old && ({...old,overview:{blocks:old.overview.blocks.map((entry,i)=>i===index?{...entry,[key]:value}:entry)}})))}<label className="text-sm">Background<select className="mt-1 w-full rounded border p-2" value={block.bgVariant} onChange={e=>setConfig(old=>old && ({...old,overview:{blocks:old.overview.blocks.map((entry,i)=>i===index?{...entry,bgVariant:e.target.value as 'cream'|'sand'}:entry)}}))}><option value="cream">Cream</option><option value="sand">Sand</option></select></label><button type="button" className="btn-secondary" onClick={()=>setConfig(old=>old && ({...old,overview:{blocks:old.overview.blocks.filter((_,i)=>i!==index)}}))}>Remove block</button></div>)}<button type="button" className="btn-secondary mt-3" disabled={config.overview.blocks.length>=4} onClick={()=>setConfig(old=>old && ({...old,overview:{blocks:[...old.overview.blocks,{titleHighlight:'',titleRest:'',description:'',image:'',bgVariant:'cream'}]}}))}>Add overview block</button></fieldset>
    <fieldset><legend className="font-semibold">Contact / back page</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">{fields([['title','Headline'],['subtitle','Message'],['email','Email'],['phone','Phone / WhatsApp'],['website','Website'],['address','Office address'],['secondaryInfo','Export / port notes'],['bannerImage','Banner image URL']],config.contactPage,(key,value)=>update('contactPage',key,value))}</div></fieldset>
    <button type="button" className="btn-primary" disabled={saving} onClick={saveConfig}>Save editorial template</button>
    <fieldset className="border-t pt-5"><legend className="font-semibold">Subcategory hero</legend><label className="block text-sm">Subcategory<select className="mt-1 w-full rounded border p-2" value={selected} onChange={e=>{const id=e.target.value;setSelected(id);const row=categories.find(item=>item._id===id);setHero(row?.heroSection || {title:row?.name || '',subtitle:'',description:'',imageUrl:'',enabled:true});}}><option value="">Choose a subcategory</option>{categories.filter(row=>row.parentCategory).map(row=><option key={row._id} value={row._id}>{row.name}</option>)}</select></label>{selected && <><div className="mt-3 grid gap-3 sm:grid-cols-2">{fields([['title','Hero title'],['subtitle','Subtitle / tag'],['description','Summary'],['imageUrl','Hero image URL']],hero,(key,value)=>setHero(old=>({...old,[key]:value})))}</div><label className="mt-3 flex gap-2 text-sm"><input type="checkbox" checked={hero.enabled} onChange={e=>setHero(old=>({...old,enabled:e.target.checked}))} />Show hero page</label><button type="button" className="btn-primary mt-3" disabled={saving} onClick={saveHero}>Save hero</button></>}</fieldset>
    <a className="inline-block rounded border px-4 py-2 text-sm" href={`${API_BASE_URL}/catalogue/export-pdf`} target="_blank" rel="noopener noreferrer">Preview editorial PDF</a>
  </section>;
}
