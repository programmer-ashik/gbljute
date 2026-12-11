import { CatalogImage } from '@/components/product/CatalogImage';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { catalogueFetch, type CatalogueProduct, type CatalogueResult } from '@/lib/familyCatalogue';
import { getRequestLanguage } from '@/lib/language';
import type { Metadata } from 'next';

export async function generateMetadata({params}:{params:Promise<{sku:string}>}):Promise<Metadata>{
  const {sku}=await params; const p=await catalogueFetch<CatalogueProduct>('/variants/'+encodeURIComponent(sku));
  return {title:p?`${p.name} · ${sku} | GBL Jute`:'Product not found | GBL Jute', description:p?.description||p?.materials, alternates:{canonical:'/catalogue/variants/'+encodeURIComponent(sku)}};
}
export default async function Variant({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params; const es = await getRequestLanguage() === 'es';
  const product = await catalogueFetch<CatalogueProduct>('/variants/' + encodeURIComponent(sku));
  if (!product || !product.variants[0]) notFound();
  const variant = product.variants[0];
  const photos=[variant.image,...(product.images??[])].filter((v):v is string=>!!v).filter((v,i,a)=>a.indexOf(v)===i);
  const specs = { SKU: variant.sku, [es?'Color':'Color']:variant.color, [es?'Tamaño':'Size']:variant.size,
    [es?'Ancho (cm)':'Width (cm)']:variant.widthCm, [es?'Alto (cm)':'Height (cm)']:variant.heightCm,
    [es?'Fondo (cm)':'Depth (cm)']:variant.depthCm, [es?'Peso (kg)':'Weight (kg)']:variant.weightKg,
    GSM:product.gsm, MOQ:product.moq, [es?'Plazo (días)':'Lead time (days)']:product.leadTimeDays,
    [es?'Materiales':'Materials']:product.materials, [es?'Especificaciones':'Specifications']:variant.specifications||product.specifications,
    [es?'Embalaje':'Packaging']:product.packaging, [es?'Cuidados':'Care']:product.care, [es?'Origen':'Origin']:product.origin,
    HS:product.hsCode, ...variant.attributes };
  const related=await catalogueFetch<CatalogueResult>('?category='+encodeURIComponent(product.family||product.category||'')+'&limit=4');
  return <main className="min-h-screen bg-[#faf8f3] px-5 py-10 text-[#223b33]"><div className="mx-auto max-w-7xl">
    <nav className="mb-8 text-sm" aria-label="Breadcrumb"><Link className="underline" href="/catalogue">{es?'Catálogo':'Catalogue'}</Link> / <Link className="underline" href={'/catalogue?category='+encodeURIComponent(product.family||product.category||'')}>{product.family||product.category}</Link> / {sku}</nav>
    <div className="grid gap-10 lg:grid-cols-2"><section aria-label={es?'Galería':'Gallery'}>{photos[0]?<a href={photos[0]} target="_blank" rel="noopener noreferrer" aria-label={es?'Ampliar imagen':'Zoom image'}><CatalogImage src={photos[0]} width={1000} height={1000} alt={product.name} className="aspect-square w-full rounded-xl bg-white object-contain"/></a>:<div className="flex aspect-square items-center justify-center rounded-xl bg-white">{es?'Imagen no disponible':'Image unavailable'}</div>}{photos.length>1&&<div className="mt-3 flex gap-3 overflow-x-auto">{photos.slice(1).map((src,i)=><a href={src} target="_blank" rel="noopener noreferrer" key={src}><CatalogImage src={src} width={130} height={130} alt={`${product.name} ${i+2}`} className="h-24 w-24 rounded object-cover"/></a>)}</div>}</section>
    <section><p className="text-xs uppercase tracking-[.2em] text-[#718076]">{product.family||product.category}</p><h1 className="mt-2 font-display text-4xl">{product.name}</h1><p className="mt-2 text-sm">SKU {sku}</p>{product.description&&<p className="mt-5 text-[#52675b]">{product.description}</p>}
      {(product.siblingVariants?.length??0)>1&&<div className="mt-6"><h2 className="font-semibold">{es?'Variantes':'Variants'}</h2><div className="mt-2 flex flex-wrap gap-2">{product.siblingVariants?.map(v=><Link key={v.sku} className={'rounded border px-3 py-2 text-sm '+(v.sku===sku?'bg-[#223b33] text-white':'border-[#d8d4c9]')} href={'/catalogue/variants/'+encodeURIComponent(v.sku)}>{v.sku}</Link>)}</div></div>}
      <h2 className="mt-8 font-display text-2xl">{es?'Ficha técnica':'Technical details'}</h2><dl className="mt-3">{Object.entries(specs).filter(([,v])=>v!=null&&v!=='').map(([k,v])=><div key={k} className="grid grid-cols-2 gap-3 border-b border-[#dedbd2] py-3 text-sm"><dt className="text-[#65746c]">{k}</dt><dd>{String(v)}</dd></div>)}</dl>
      <a className="mt-7 inline-block rounded bg-[#223b33] px-5 py-3 text-sm text-white" href={'/api/v1/catalogue/variants/'+encodeURIComponent(sku)+'/spec-sheet'}>{es?'Descargar ficha técnica':'Download spec sheet'}</a><a className="ml-3 inline-block rounded border border-[#223b33] px-5 py-3 text-sm" href={'/api/v1/catalogue/qr.svg?target=product&sku='+encodeURIComponent(sku)+'&download=true'}>{es?'Descargar QR':'Download QR'}</a>
    </section></div>
    {related&&related.data.filter(p=>p.id!==product.id).length>0&&<section className="mt-20"><h2 className="font-display text-3xl">{es?'Productos relacionados':'Related products'}</h2><div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{related.data.filter(p=>p.id!==product.id).slice(0,4).map(p=><Link key={p.id} className="rounded-xl bg-white p-3" href={'/catalogue/variants/'+encodeURIComponent(p.variants[0]?.sku??'')}>{p.image&&<CatalogImage src={p.image} width={400} height={400} alt={p.name} className="aspect-square w-full object-cover"/>}<span className="mt-3 block font-display text-lg">{p.name}</span></Link>)}</div></section>}
  </div></main>;
}
