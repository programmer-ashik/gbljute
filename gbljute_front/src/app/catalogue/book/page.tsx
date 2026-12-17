import { catalogueFetch, catalogueTemplateFetch, categoryTreeFetch, type CatalogueResult, type CategoryTreeNode } from '@/lib/familyCatalogue';
import { getRequestLanguage } from '@/lib/language';
import BookReader from './reader';
import type { Metadata } from 'next';
import { catalogueText } from '@/i18n/catalogue';
export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  return {
    title: `${catalogueText(language, 'digitalCatalogue')} | GBL Jute`,
    description: catalogueText(language, 'catalogueMetaDescription'),
  };
}
export default async function BookPage({searchParams}:{searchParams:Promise<{category?:string;page?:string;search?:string;p?:string}>}){
  const input=await searchParams; const language=await getRequestLanguage();
  const [result, template, editorial, categoryTree]=await Promise.all([catalogueFetch<CatalogueResult>('?limit=60&page='+encodeURIComponent(input.page||'1')+(input.category?'&category='+encodeURIComponent(input.category):'')+(input.search?'&search='+encodeURIComponent(input.search):'')), catalogueTemplateFetch(), catalogueFetch<import('./reader').EditorialData>('/pages'+(input.category?'?category='+encodeURIComponent(input.category):'')), categoryTreeFetch()]);
  if(!result)throw new Error('Catalogue unavailable');
  const flatten=(nodes:CategoryTreeNode[],depth=0):{slug:string;name:string;depth:number}[]=>nodes.flatMap(node=>[{slug:node.slug,name:node.name,depth},...flatten(node.children||[],depth+1)]);
  const categoryOptions=categoryTree ? flatten(categoryTree) : result.categories;
  return <BookReader key={`${input.category||''}:${input.search||''}:${input.page||'1'}`} result={result} template={template} editorial={editorial} categoryOptions={categoryOptions} category={input.category||''} search={input.search||''} language={language} initialPage={Number(input.p)||0}/>;
}
