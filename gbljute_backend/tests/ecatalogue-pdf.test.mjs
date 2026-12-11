import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { Category } from '../dist/models/category.model.js';
import { Product } from '../dist/models/product.model.js';
import { streamFamilyCataloguePdf } from '../dist/services/family-catalogue-pdf.service.js';

const original={categoryFind:Category.find,productFind:Product.find,count:Product.countDocuments,distinct:Product.distinct,fetch:globalThis.fetch};
const categories=[{_id:'cat-bags',slug:'bags',name:'Bags',isActive:true},{_id:'cat-rugs',slug:'rugs',name:'Rugs',isActive:true}];
const products=[
  {_id:'p1',name:'Sample bag',category:'cat-bags',images:['https://res.cloudinary.com/demo/image/upload/sample.png'],materials:{en:'Jute'},variants:[{sku:'BAG-1',size:'ONE',color:'Natural',weight:400,stock:5,attributes:{}}]},
  {_id:'p2',name:'Sample rug',category:'cat-rugs',images:[],materials:{en:'Jute'},variants:[{sku:'RUG-1',size:'ONE',color:'Natural',weight:800,stock:5,attributes:{}}]},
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
function install(){Category.find=()=>chain(categories);Product.find=query=>chain(matching(query));Product.countDocuments=async query=>matching(query).length;Product.distinct=async()=>[];
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=','base64');
  globalThis.fetch=async()=>new Response(png,{headers:{'content-type':'image/png'}});
}
function restore(){Category.find=original.categoryFind;Product.find=original.productFind;Product.countDocuments=original.count;Product.distinct=original.distinct;globalThis.fetch=original.fetch;}
async function render(category,sku){const stream=new PassThrough();const chunks=[];stream.on('data',c=>chunks.push(c));stream.set=()=>stream;const finished=new Promise((resolve,reject)=>{stream.on('end',resolve);stream.on('error',reject)});await streamFamilyCataloguePdf(stream,'en',category,sku);await finished;return Buffer.concat(chunks).toString('latin1');}
test('full, category and SKU PDFs stream print pages with QR image',async()=>{
  install();try{
    for(const [category,sku,pages] of [[undefined,undefined,3],['bags',undefined,2],[undefined,'BAG-1',2]]){
      const pdf=await render(category,sku);assert.match(pdf,/^%PDF-/);assert.match(pdf,/\/Type \/Page\b/);assert.match(pdf,/\/Subtype \/Image/);assert.ok(pdf.length>1000);assert.equal((pdf.match(/\/Type \/Page\b/g)??[]).length,pages);if(category==='bags')assert.ok((pdf.match(/\/Subtype \/Image/g)??[]).length>=2,'product photo and QR image are embedded');
    }
  }finally{restore()}
});
