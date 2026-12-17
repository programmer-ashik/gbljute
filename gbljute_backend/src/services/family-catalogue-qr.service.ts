import QRCode from 'qrcode';
import { env } from '../config/env.js';
import { readCatalogue } from './family-catalogue.service.js';
import type { SupportedLocale } from '../constants/locales.js';
import { ApiError } from '../utils/api-error.js';

export type QrTarget = 'catalogue' | 'category' | 'product' | 'pdf';
export const cataloguePublicBase = () =>
  /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/?$/i.test(env.APP_PUBLIC_URL)
    ? 'https://gbltrade.es'
    : env.APP_PUBLIC_URL.replace(/\/$/, '');
export async function catalogueQrUrl(target:QrTarget, language:SupportedLocale, category?:string, sku?:string, code?:string){
  const base=cataloguePublicBase();
  if (target==='category' || (target==='pdf'&&category)) {
    if(!category)throw new ApiError(400,'Category required');
    const result=await readCatalogue({category,sort:'name',page:1,limit:1},language);
    if(!result.categories.some(c=>c.slug===category))throw new ApiError(404,'Category not found');
  }
  if(target==='product'){
    if(!sku)throw new ApiError(400,'SKU required');
    await readCatalogue({sort:'name',page:1,limit:1},language,sku);
  }
  const path=target==='product'?`/catalogue/variants/${encodeURIComponent(sku!)}`:target==='pdf'?'/api/v1/catalogue/export-pdf':'/catalogue';
  const url=new URL(path,base);
  if(category && target!=='product')url.searchParams.set('category',category);
  if(code)url.searchParams.set('qr',code);
  return url.toString();
}
export async function catalogueQrSvg(url:string){return QRCode.toString(url,{type:'svg',errorCorrectionLevel:'M',margin:4,width:512});}
export async function catalogueQrPng(url:string){return QRCode.toBuffer(url,{type:'png',errorCorrectionLevel:'M',margin:3,width:256});}
