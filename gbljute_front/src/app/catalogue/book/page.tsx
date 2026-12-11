import { catalogueFetch, type CatalogueResult } from '@/lib/familyCatalogue';
import { getRequestLanguage } from '@/lib/language';
import BookReader from './reader';
import type { Metadata } from 'next';
export const metadata:Metadata={title:'Digital E-Catalogue | GBL Jute',description:'Browse the published GBL Jute product collection in an accessible digital book.'};
export default async function BookPage({searchParams}:{searchParams:Promise<{category?:string;page?:string}>}){
  const input=await searchParams; const es=await getRequestLanguage()==='es';
  const result=await catalogueFetch<CatalogueResult>('?limit=60&page='+encodeURIComponent(input.page||'1')+(input.category?'&category='+encodeURIComponent(input.category):''));
  if(!result)throw new Error('Catalogue unavailable');
  return <BookReader result={result} category={input.category||''} es={es}/>;
}
