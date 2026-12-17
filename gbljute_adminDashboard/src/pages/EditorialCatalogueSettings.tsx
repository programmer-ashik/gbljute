import { useEffect, useState, type ChangeEvent } from 'react';
import { toast } from 'react-toastify';
import { API_BASE_URL, getAccessToken } from '@/utils';

type Config = {
  cover: { yearLabel:string; mainTitle:string; subtitle:string; heroImage:string; leftDecorImage:string; rightDecorImage:string; footerBrand:string; footerEmail:string; footerAddress:string };
  overview: { blocks: { titleHighlight:string; titleRest:string; description:string; image:string; bgVariant:'cream'|'sand' }[] };
  reader: { collectionImage:string; overviewImage:string; backgroundImage:string; backgroundColor:string; pageColor:string; textColor:string; textSize:number; fontFamily:'serif'|'sans'|'mono'; header:string; footer:string; overlays:{page:string;text:string;x:number;y:number;size:number;bold:boolean}[]; productsPerPage:1|2|4; groupVariants:boolean };
  contactPage: { title:string; subtitle:string; email:string; phone:string; website:string; address:string; secondaryInfo:string; bannerImage:string };
};
type Hero = { title:string; subtitle:string; description:string; imageUrl:string; enabled:boolean };
type Category = { _id:string; name:string; parentCategory?:string|null; heroSection?:Hero };
const fields = (names: [string,string][], values: Record<string,string | boolean>, change:(key:string,value:string)=>void) => names.map(([key,label]) => <label key={key} className="text-sm">{label}<input className="mt-1 w-full rounded border p-2" value={String(values[key] || '')} onChange={e => change(key,e.target.value)} /></label>);

const convertImageToWebp = async (file: File): Promise<Blob> => {
  if (file.size > 8 * 1024 * 1024) throw new Error('Choose an image smaller than 8 MB.');
  if (typeof createImageBitmap === 'undefined') throw new Error('This browser cannot convert images to WebP.');

  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 40_000_000) {
      throw new Error('Image dimensions are too large to upload.');
    }

    const scale = Math.min(1, 2000 / bitmap.width, 2500 / bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the image for upload.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.82, 0.72, 0.62]) {
      const webp = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => blob ? resolve(blob) : reject(new Error('WebP conversion failed.')),
          'image/webp',
          quality,
        );
      });
      if (webp.type !== 'image/webp') throw new Error('WebP conversion is not supported by this browser.');
      if (webp.size <= 3 * 1024 * 1024) return webp;
    }
    throw new Error('The converted image is larger than 3 MB. Choose a smaller image.');
  } finally {
    bitmap.close();
  }
};

export function TemplateImageField({ label, value, onChange }: { label:string; value:string; onChange:(value:string)=>void }) {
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
  const headers = () => ({ 'Content-Type':'application/json', Authorization:`Bearer ${getAccessToken() || ''}` });
  useEffect(() => {
    fetch(`${API_BASE_URL}/catalogue/config`,{headers:headers()}).then(r => r.json()).then(payload => setConfig({
      ...payload,
      reader: { collectionImage:'', overviewImage:'', backgroundImage:'', backgroundColor:'#fbf9f5', pageColor:'#f4efe6', textColor:'#000000', textSize:12, fontFamily:'serif', header:'', footer:'', overlays:[], productsPerPage:1, groupVariants:false, ...payload.reader },
    })).catch(() => toast.error('Could not load catalogue settings'));
    fetch(`${API_BASE_URL}/categories?limit=200&includeInactive=true`,{headers:headers()}).then(r => r.json()).then(payload => setCategories(payload.data?.data || [])).catch(() => toast.error('Could not load categories'));
  }, []);
  const update = (section:'cover'|'contactPage',key:string,value:string | number) => setConfig(old => old && ({...old,[section]:{...old[section],[key]:value}}));
  const send = async (url:string,method:string,body:unknown) => { const response = await fetch(url,{method,headers:headers(),body:JSON.stringify(body)}); if(!response.ok) throw new Error((await response.json().catch(()=>({message:'Save failed'}))).message || 'Save failed'); return response.json(); };
  const saveConfig = async () => { if(!config)return; setSaving(true);try { const response=await fetch(`${API_BASE_URL}/catalogue/config`,{cache:'no-store'});if(!response.ok)throw new Error('Could not refresh catalogue settings');const latest=await response.json() as Config;await send(`${API_BASE_URL}/catalogue/config`,'PUT',{...config,reader:latest.reader});toast.success('Catalogue template saved'); } catch(error) { toast.error(String(error)); } finally {setSaving(false);} };
  const saveHero = async () => { if(!selected)return;setSaving(true);try { await send(`${API_BASE_URL}/categories/${selected}/hero`,'PATCH',hero);setCategories(rows => rows.map(row => row._id===selected?{...row,heroSection:hero}:row));toast.success('Subcategory hero saved'); } catch(error) {toast.error(String(error));}finally{setSaving(false);} };
  if(!config)return <p>Loading editorial catalogue settings…</p>;
  return <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><div><h3 className="text-lg font-semibold">Editorial catalogue template</h3><p className="text-sm text-slate-500">Upload template images here. They are converted to WebP and stored in the application database; these uploads do not use Cloudinary.</p></div>
    <fieldset><legend className="font-semibold">Cover</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">{fields([['yearLabel','Year / season'],['mainTitle','Main title'],['subtitle','Subtitle'],['footerBrand','Footer brand'],['footerEmail','Footer email'],['footerAddress','Footer address']],config.cover,(key,value)=>update('cover',key,value))}<TemplateImageField label="Main cover image" value={config.cover.heroImage} onChange={value=>update('cover','heroImage',value)} /></div></fieldset>
    <fieldset><legend className="font-semibold">Overview blocks (up to four)</legend><p className="text-xs text-slate-500">Edit the overview image in Book view editor. When empty, the overview uses the first four published categories.</p>{config.overview.blocks.map((block,index)=><div key={index} className="mt-3 grid gap-2 rounded border p-3 sm:grid-cols-2">{fields([['titleHighlight','Green title'],['titleRest','Dark title'],['description','Description']],block,(key,value)=>setConfig(old=>old && ({...old,overview:{blocks:old.overview.blocks.map((entry,i)=>i===index?{...entry,[key]:value}:entry)}})))}<label className="text-sm">Background<select className="mt-1 w-full rounded border p-2" value={block.bgVariant} onChange={e=>setConfig(old=>old && ({...old,overview:{blocks:old.overview.blocks.map((entry,i)=>i===index?{...entry,bgVariant:e.target.value as 'cream'|'sand'}:entry)}}))}><option value="cream">Cream</option><option value="sand">Sand</option></select></label><button type="button" className="btn-secondary" onClick={()=>setConfig(old=>old && ({...old,overview:{blocks:old.overview.blocks.filter((_,i)=>i!==index)}}))}>Remove block</button></div>)}<button type="button" className="btn-secondary mt-3" disabled={config.overview.blocks.length>=4} onClick={()=>setConfig(old=>old && ({...old,overview:{blocks:[...old.overview.blocks,{titleHighlight:'',titleRest:'',description:'',image:'',bgVariant:'cream'}]}}))}>Add overview block</button></fieldset>
    <fieldset><legend className="font-semibold">Contact / back page</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">{fields([['title','Headline'],['subtitle','Message'],['email','Email'],['phone','Phone / WhatsApp'],['website','Website'],['address','Office address'],['secondaryInfo','Export / port notes']],config.contactPage,(key,value)=>update('contactPage',key,value))}<TemplateImageField label="Banner image" value={config.contactPage.bannerImage} onChange={value=>update('contactPage','bannerImage',value)} /></div></fieldset>
    <button type="button" className="btn-primary" disabled={saving} onClick={saveConfig}>Save editorial template</button>
    <fieldset className="border-t pt-5"><legend className="font-semibold">Subcategory hero</legend><label className="block text-sm">Subcategory<select className="mt-1 w-full rounded border p-2" value={selected} onChange={e=>{const id=e.target.value;setSelected(id);const row=categories.find(item=>item._id===id);setHero(row?.heroSection || {title:'',subtitle:'',description:'',imageUrl:row?.heroSection?.imageUrl || '',enabled:true});}}><option value="">Choose a subcategory</option>{categories.filter(row=>row.parentCategory).map(row=><option key={row._id} value={row._id}>{row.name}</option>)}</select></label>{selected && <><div className="mt-3 grid gap-3 sm:grid-cols-2">{fields([['title','Hero title'],['subtitle','Subtitle / tag'],['description','Summary']],hero,(key,value)=>setHero(old=>({...old,[key]:value}))) }<TemplateImageField label="Hero image" value={hero.imageUrl} onChange={value=>setHero(old=>({...old,imageUrl:value}))} /></div><label className="mt-3 flex gap-2 text-sm"><input type="checkbox" checked={hero.enabled} onChange={e=>setHero(old=>({...old,enabled:e.target.checked}))} />Show hero page</label><button type="button" className="btn-primary mt-3" disabled={saving} onClick={saveHero}>Save hero</button></>}</fieldset>
    <a className="inline-block rounded border px-4 py-2 text-sm" href={`${API_BASE_URL}/catalogue/export-pdf`} target="_blank" rel="noopener noreferrer">Preview editorial PDF</a>
  </section>;
}
