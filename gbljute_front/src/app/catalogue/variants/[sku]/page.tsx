import { CatalogImage } from '@/components/product/CatalogImage';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { catalogueFetch, type CatalogueProduct, type CatalogueResult } from '@/lib/familyCatalogue';
import { getRequestLanguage } from '@/lib/language';
import type { Metadata } from 'next';
import { catalogueText, type CatalogueCopyKey } from '@/i18n/catalogue';

export async function generateMetadata({params}:{params:Promise<{sku:string}>}):Promise<Metadata>{
  const {sku}=await params; const p=await catalogueFetch<CatalogueProduct>('/variants/'+encodeURIComponent(sku));
  return {title:p?`${p.name} · ${sku} | GBL Jute`:'Product not found | GBL Jute', description:p?.description||p?.materials, alternates:{canonical:'/catalogue/variants/'+encodeURIComponent(sku)}};
}
export default async function Variant({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params; const language = await getRequestLanguage();
  const text = (key: CatalogueCopyKey) => catalogueText(language, key);
  const product = await catalogueFetch<CatalogueProduct>('/variants/' + encodeURIComponent(sku));
  if (!product || !product.variants[0]) notFound();
  const variant = product.variants[0];
  const photos=[variant.image,...(product.images??[])].filter((v):v is string=>!!v).filter((v,i,a)=>a.indexOf(v)===i);
  const specs = { SKU: variant.sku, [text('color')]:variant.color, [text('size')]:variant.size,
    [text('width')]:variant.widthCm, [text('height')]:variant.heightCm,
    [text('depth')]:variant.depthCm, [text('weight')]:variant.weightKg,
    GSM:product.gsm, MOQ:product.moq, [text('leadTime')]:product.leadTimeDays,
    [text('materials')]:product.materials, [text('specifications')]:variant.specifications||product.specifications,
    [text('packaging')]:product.packaging, [text('care')]:product.care, [text('origin')]:product.origin,
    HS:product.hsCode, ...variant.attributes };
  const related=await catalogueFetch<CatalogueResult>('?category='+encodeURIComponent(product.family||product.category||'')+'&limit=4');
  return <main className="min-h-screen bg-[#faf8f3] px-5 py-10 text-[#223b33]"><div className="mx-auto max-w-7xl">
    <nav className="mb-8 text-sm" aria-label={text('breadcrumb')}><Link className="underline" href="/catalogue">{text('catalogue')}</Link> / <Link className="underline" href={'/catalogue?category='+encodeURIComponent(product.family||product.category||'')}>{product.family||product.category}</Link> / {sku}</nav>
    <div className="grid gap-10 lg:grid-cols-2"><section aria-label={text('gallery')}>{photos[0]?<a href={photos[0]} target="_blank" rel="noopener noreferrer" aria-label={text('zoomImage')}><CatalogImage src={photos[0]} width={1000} height={1000} alt={product.name} className="aspect-square w-full rounded-xl bg-white object-contain"/></a>:<div className="flex aspect-square items-center justify-center rounded-xl bg-white">{text('imageUnavailable')}</div>}{photos.length>1&&<div className="mt-3 flex gap-3 overflow-x-auto">{photos.slice(1).map((src,i)=><a href={src} target="_blank" rel="noopener noreferrer" key={src}><CatalogImage src={src} width={130} height={130} alt={`${product.name} ${i+2}`} className="h-24 w-24 rounded object-cover"/></a>)}</div>}</section>
    <section><p className="text-xs uppercase tracking-[.2em] text-[#718076]">{product.family||product.category}</p><h1 className="mt-2 font-display text-4xl">{product.name}</h1><p className="mt-2 text-sm">SKU {sku}</p>{product.description&&<p className="mt-5 text-[#52675b]">{product.description}</p>}
      {(product.siblingVariants?.length??0)>1&&<div className="mt-6"><h2 className="font-semibold">{text('variants')}</h2><div className="mt-2 flex flex-wrap gap-2">{product.siblingVariants?.map(v=><Link key={v.sku} className={'rounded border px-3 py-2 text-sm '+(v.sku===sku?'bg-[#223b33] text-white':'border-[#d8d4c9]')} href={'/catalogue/variants/'+encodeURIComponent(v.sku)}>{v.sku}</Link>)}</div></div>}
      <h2 className="mt-8 font-display text-2xl">{text('technicalDetails')}</h2><dl className="mt-3">{Object.entries(specs).filter(([,v])=>v!=null&&v!=='').map(([k,v])=><div key={k} className="grid grid-cols-2 gap-3 border-b border-[#dedbd2] py-3 text-sm"><dt className="text-[#65746c]">{k}</dt><dd>{String(v)}</dd></div>)}</dl>
      <a className="mt-7 inline-block rounded bg-[#223b33] px-5 py-3 text-sm text-white" href={'/api/v1/catalogue/variants/'+encodeURIComponent(sku)+'/spec-sheet'}>{text('downloadSpecSheet')}</a><a className="ml-3 inline-block rounded border border-[#223b33] px-5 py-3 text-sm" href={'/api/v1/catalogue/qr.svg?target=product&sku='+encodeURIComponent(sku)+'&download=true'}>{text('downloadQr')}</a>
    </section></div>
    {related&&related.data.filter(p=>p.id!==product.id).length>0&&<section className="mt-20"><h2 className="font-display text-3xl">{text('relatedProducts')}</h2><div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{related.data.filter(p=>p.id!==product.id).slice(0,4).map(p=><Link key={p.id} className="rounded-xl bg-white p-3" href={'/catalogue/variants/'+encodeURIComponent(p.variants[0]?.sku??'')}>{p.image&&<CatalogImage src={p.image} width={400} height={400} alt={p.name} className="aspect-square w-full object-cover"/>}<span className="mt-3 block font-display text-lg">{p.name}</span></Link>)}</div></section>}
  </div></main>;
}
