import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { catalogueQrPng, catalogueQrUrl } from './family-catalogue-qr.service.js';
import { readCatalogue } from './family-catalogue.service.js';
import type { SupportedLocale } from '../constants/locales.js';

async function safeProductImage(raw?: string): Promise<Buffer | undefined> {
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com') return;
    const response = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
    if (!response.ok || !/^image\/(jpeg|png)$/.test(response.headers.get('content-type')?.split(';')[0] ?? '')) return;
    const bytes = Buffer.from(await response.arrayBuffer());
    return bytes.length <= 2_000_000 ? bytes : undefined;
  } catch { return; }
}

export async function streamFamilyCataloguePdf(res: Response, language: SupportedLocale, category?: string, sku?: string) {
  if (sku) await readCatalogue({sort:'name',page:1,limit:1},language,sku,false);
  const doc = new PDFDocument({ size: 'A4', margin: 52, bufferPages: false, autoFirstPage: false });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${sku ? 'spec-sheet' : category ? 'category-catalogue' : 'full-catalogue'}.pdf"`, 'Cache-Control': 'private, no-store' });
  doc.pipe(res);
  const title = sku ? (language === 'es' ? 'Ficha técnica' : 'Technical specification') : (language === 'es' ? 'Catálogo digital' : 'E-Catalogue');
  doc.addPage(); doc.rect(0,0,595,842).fill('#eee9de'); doc.fillColor('#223b33').fontSize(13).text('GBL JUTE',52,68,{characterSpacing:3});
  doc.fontSize(38).text(title,52,300,{width:490}); if(category)doc.fontSize(17).text(category,52,370);
  const qrUrl=await catalogueQrUrl(sku?'product':category?'category':'catalogue',language,category,sku);
  doc.image(await catalogueQrPng(qrUrl),52,580,{width:105}); doc.fontSize(9).text(qrUrl,52,700,{width:490});
  doc.fontSize(10).text(new Date().toISOString().slice(0,10),52,760);
  let page = 1; const section = (heading:string) => { doc.addPage(); page++; doc.fillColor('#223b33').fontSize(24).text(heading,52,50); doc.moveTo(52,88).lineTo(543,88).stroke('#b9b5aa'); doc.fontSize(9).text(`${page}`,520,775); doc.y = 110; };
  let currentFamily = '';
  for (let batch=1; batch<=10000; batch++) {
    const result = await readCatalogue({category,sort:'name',page:batch,limit:60},language,sku,false);
    if (!result.data.length) break;
    for(const product of result.data){
      if(!sku&&product.family!==currentFamily){ currentFamily=product.family??''; section(result.categories.find(c=>c.slug===currentFamily)?.name??currentFamily); }
      if(doc.y>680 || sku){ section(product.name); }
      doc.moveDown(1).fillColor('#223b33').fontSize(16).text(product.name);
      const image = await safeProductImage(product.image);
      if (image && doc.y < 480) { try { doc.image(image, 52, doc.y + 8, { fit: [180,180] }); doc.y += 190; } catch { /* Invalid image: continue with verified text. */ } }
      doc.fontSize(10).fillColor('#53645d');
      if(product.materials)doc.text(`${language==='es'?'Materiales':'Materials'}: ${product.materials}`);
      if(product.moq!=null)doc.text(`MOQ: ${product.moq}`);
      if(product.leadTimeDays!=null)doc.text(`${language==='es'?'Plazo':'Lead time'}: ${product.leadTimeDays} days`);
      for(const v of product.variants){doc.moveDown(.4).fontSize(11).fillColor('#223b33').text(`SKU ${v.sku}`);doc.fontSize(9).fillColor('#53645d');if(v.color)doc.text(`Color: ${v.color}`);if(v.widthCm!=null||v.heightCm!=null)doc.text(`Dimensions: ${v.widthCm??'—'} × ${v.heightCm??'—'} cm`);if(v.weightKg!=null)doc.text(`Weight: ${v.weightKg} kg`);for(const [k,value] of Object.entries(v.attributes))doc.text(`${k}: ${value}`);}
      if(product.packaging)doc.text(`Packaging: ${product.packaging}`);if(product.care)doc.text(`Care: ${product.care}`);doc.moveDown(1);
    }
    if(batch*60>=result.total)break;
  }
  doc.end();
}
