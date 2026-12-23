import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { writeFileSync } from 'node:fs';
import { Category } from '../dist/models/category.model.js';
import { AppSettings } from '../dist/models/settings.model.js';
import { Product } from '../dist/models/product.model.js';
import { streamFamilyCataloguePdf } from '../dist/services/family-catalogue-pdf.service.js';
import { readCatalogue } from '../dist/services/family-catalogue.service.js';

const original={categoryFind:Category.find,settingsFind:AppSettings.findOne,productFind:Product.find,count:Product.countDocuments,distinct:Product.distinct,fetch:globalThis.fetch};
const categories=[{_id:'cat-bags',slug:'bags',name:'Bags',isActive:true},{_id:'cat-rugs',slug:'rugs',name:'Rugs',isActive:true}];
const products=[
  {_id:'p1',name:'Sample bag',category:'cat-bags',images:['https://res.cloudinary.com/demo/image/upload/sample.png'],materials:{en:'Jute'},variants:[{sku:'BAG-1',price:12.5,size:'ONE',color:'Natural',weight:400,stock:5,attributes:{}}]},
  {_id:'p2',name:'Sample rug',category:'cat-rugs',images:[],materials:{en:'Jute'},variants:[{sku:'RUG-1',price:10,size:'ONE',color:'Natural',weight:800,stock:5,attributes:{}}]},
];
function chain(rows){const state={rows};const api={select(){return api},sort(){return api},skip(n){state.rows=state.rows.slice(n);return api},limit(n){state.rows=state.rows.slice(0,n);return api},lean:async()=>state.rows};return api;}
function matching(query){return products.filter(p=>{
  const clauses=query.$and??[];
  const categoryClause=clauses.find(c=>c.$or?.some(x=>x.category?.$in));
  if(categoryClause && !categoryClause.$or.some(x=>x.category?.$in?.includes(p.category)))return false;
  const variantClause=clauses.find(c=>c.variants?.$elemMatch);
  if(variantClause){const terms=variantClause.variants.$elemMatch.$and; if(terms.some(t=>t.sku&&t.sku!==p.variants[0].sku))return false;}
  return true;
})}
function install(){Category.find=()=>chain(categories);AppSettings.findOne=()=>({select:()=>({lean:async()=>null})});Product.find=query=>chain(matching(query));Product.countDocuments=async query=>matching(query).length;Product.distinct=async()=>[];
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=','base64');
  globalThis.fetch=async()=>new Response(png,{headers:{'content-type':'image/png'}});
}
function restore(){Category.find=original.categoryFind;AppSettings.findOne=original.settingsFind;Product.find=original.productFind;Product.countDocuments=original.count;Product.distinct=original.distinct;globalThis.fetch=original.fetch;}
async function render(category,sku,staff=false,inline=false){const stream=new PassThrough();const chunks=[];stream.on('data',c=>chunks.push(c));stream.set=(headers)=>{stream.headers=headers;return stream};const finished=new Promise((resolve,reject)=>{stream.on('end',resolve);stream.on('error',reject)});await streamFamilyCataloguePdf(stream,'en',category,sku,staff,inline);await finished;const output=Buffer.concat(chunks);if(process.env.PDF_PREVIEW_PATH && !category && !sku && !staff)writeFileSync(process.env.PDF_PREVIEW_PATH,output);return {pdf:output.toString('latin1'),headers:stream.headers};}
test('full, category and SKU PDFs stream print pages with QR image',async()=>{
  install();try{
    for(const [category,sku,pages] of [[undefined,undefined,4],['bags',undefined,4],[undefined,'BAG-1',4]]){
      const {pdf}=await render(category,sku);assert.match(pdf,/^%PDF-/);assert.match(pdf,/\/Type \/Page\b/);assert.match(pdf,/\/Subtype \/Image/);assert.ok(pdf.length>1000);assert.equal((pdf.match(/\/Type \/Page\b/g)??[]).length,pages);if(category==='bags')assert.ok((pdf.match(/\/Subtype \/Image/g)??[]).length>=2,'product photo and QR image are embedded');assert.match(pdf,/\/URI\s*\(/,'category and product links are clickable');
    }
  }finally{restore()}
});

test('PDF starts a new sheet after eight SKU items', async () => {
  const originalVariants = products[0].variants;
  products[0].variants = Array.from({ length: 8 }, (_, i) => ({ ...originalVariants[0], sku: `BAG-${i + 1}` }));
  install();
  try {
    const {pdf} = await render();
    assert.equal((pdf.match(/\/Type \/Page\b/g) ?? []).length, 5);
  } finally {
    restore();
    products[0].variants = originalVariants;
  }
});

test('public catalogue PDF supports inline browser preview', async () => {
  install();
  try {
    const {pdf, headers} = await render('bags', undefined, false, true);
    assert.match(pdf, /^%PDF-/);
    assert.match(headers['Content-Disposition'], /^inline;/);
    assert.equal(headers['Content-Type'], 'application/pdf');
  } finally { restore(); }
});

test('authorized staff PDF renders with private price data available', async () => {
  install();
  try {
    const {pdf} = await render(undefined, undefined, true);
    assert.match(pdf, /^%PDF-/);
    assert.equal((pdf.match(/\/Type \/Page\b/g) ?? []).length, 4);
  } finally { restore(); }
});

test('public catalogue response does not expose variant price or staff code', async () => {
  install();
  try {
    const result = await readCatalogue({ sort: 'name', page: 1, limit: 24 }, 'en');
    const json = JSON.stringify(result);
    assert.ok(result.data.length > 0);
    assert.doesNotMatch(json, /priceCode|"price"/);
  } finally { restore(); }
});
