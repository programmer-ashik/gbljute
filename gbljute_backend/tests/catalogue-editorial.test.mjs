import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildEditorialHtml } from '../dist/services/catalogue-editorial-html.service.js';
import { inlineImages } from '../dist/services/catalogue-editorial-pdf.service.js';
import { isPublicImageAddress } from '../dist/services/catalogue-pdf-image.service.js';
const run = promisify(execFile);
const product = { id:'one', name:'Natural tote', itemCode:'GBL-JHB-001', category:'tote-bags', materials:'Jute', image:'', variants:[{sku:'GBL-JHB-001-OLV-ONE', size:'One', color:'Olive',widthCm:30,heightCm:40}] };
const category = {slug:'tote-bags',name:'Tote Bags',description:'',image:'',heroSection:{title:'Tote Bags',subtitle:'Natural collection',description:'',imageUrl:'',enabled:true}};
const config = {cover:{yearLabel:'2027 collections',mainTitle:'ECO BAGS',subtitle:'JUTE / CANVAS',heroImage:'',leftDecorImage:'',rightDecorImage:'',footerBrand:'GBL JUTE',footerEmail:'',footerAddress:''},overview:{blocks:[]},contactPage:{title:'Contact us',subtitle:'',email:'',phone:'',website:'gbljute.com',address:'',secondaryInfo:'',bannerImage:''}};
test('editorial HTML includes cover, overview, hero, products, and contact without prices', () => {
  const html = buildEditorialHtml({config,categories:[category],products:[product]}, {
    siteUrl:'https://gbltrade.es', qrBySku:{'GBL-JHB-001-OLV-ONE':'data:image/png;base64,AAAA'}, language:'en',
  });
  assert.equal((html.match(/class="sheet /g)||[]).length, 5);
  assert.ok(html.indexOf('class="sheet hero"') < html.indexOf('class="sheet products"'));
  assert.match(html,/GBL-JHB-001-OLV-ONE/);
  assert.doesNotMatch(html,/priceCode|P-\d{5}/);
  assert.match(html,/@page\{size:A4;margin:0\}/);
  assert.match(html,/https:\/\/gbltrade\.es\/catalogue\?category=tote-bags/);
  assert.match(html,/https:\/\/gbltrade\.es\/catalogue\/variants\/GBL-JHB-001-OLV-ONE/);
  assert.match(html,/class="collection-image"/);
  assert.match(html,/class="product-qr" src="data:image\/png;base64,AAAA"/);
});
test('product list uses eight linked items per PDF page', () => {
  const variants = Array.from({ length: 9 }, (_, index) => ({ ...product.variants[0], sku: `TOTE-${index + 1}` }));
  const html = buildEditorialHtml({ config, categories: [category], products: [{ ...product, variants }] });
  const productSheets = [...html.matchAll(/<section class="sheet products">([\s\S]*?)<\/section>/g)];
  assert.equal(productSheets.length, 2);
  assert.equal((productSheets[0][1].match(/<article class="card">/g) || []).length, 8);
  assert.equal((productSheets[1][1].match(/<article class="card">/g) || []).length, 1);
  assert.match(productSheets[0][1], /CATEGORY/);
  assert.match(productSheets[0][1], /COLOR/);
  assert.match(productSheets[0][1], /VIEW PRODUCT/);
  assert.doesNotMatch(productSheets[0][1], /PRICE/);
});
test('PDF image replacement removes the entire failed image tag and alt text', async () => {
  const html = '<div><img src="http://127.0.0.1/private.png" alt="Horticulture"></div>';
  const replaced = await inlineImages(html);
  assert.doesNotMatch(replaced, /alt=|Horticulture|<img/);
  assert.match(replaced, /class="placeholder"/);
  assert.equal(isPublicImageAddress('127.0.0.1'), false);
  assert.equal(isPublicImageAddress('192.168.1.1'), false);
  assert.equal(isPublicImageAddress('::1'), false);
  assert.equal(isPublicImageAddress('8.8.8.8'), true);
  const qr = '<img src="data:image/png;base64,AAAA" alt="QR">';
  assert.equal(await inlineImages(qr), qr);
});
test('Chrome prints five editorial A4 pages', async t => {
  const chrome = process.env.CHROME_EXECUTABLE_PATH;
  if (!chrome) return t.skip('Set CHROME_EXECUTABLE_PATH to run local PDF smoke test');
  const dir = await mkdtemp(join(tmpdir(),'gbl-editorial-test-'));
  try {
    const source = join(dir,'source.html'), target = join(dir,'output.pdf');
    await writeFile(source,buildEditorialHtml({config,categories:[category],products:[product]}));
    await run(chrome,['--headless','--disable-gpu','--no-pdf-header-footer',`--print-to-pdf=${target}`,`file://${source}`],{timeout:90000});
    const bytes=await readFile(target);
    assert.ok(bytes.length>1000);
    assert.equal((bytes.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,5);
  } finally {await rm(dir,{recursive:true,force:true});}
});
