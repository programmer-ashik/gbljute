import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import net from 'node:net';
import express from 'express';
import mongoose from 'mongoose';

test('Phase 1 migration and authenticated API on an isolated MongoDB server', { timeout: 120000 }, async t => {
  assert.ok(process.env.MONGOD_BIN, 'Set MONGOD_BIN to a local mongod executable');
  const stage = await mkdtemp(join(tmpdir(),'jute-phase1-'));
  const probe = net.createServer().listen(0,'127.0.0.1');
  await once(probe,'listening');
  const port = probe.address().port;
  await new Promise(r => probe.close(r));
  const dbpath = join(stage,'data');
  await mkdir(dbpath);
  const daemon = spawn(process.env.MONGOD_BIN, ['--dbpath',dbpath,'--port',String(port),'--bind_ip','127.0.0.1','--nounixsocket','--logpath',join(stage,'mongo.log')], { stdio:'ignore' });
  const exited = once(daemon,'exit');
  let http, settingsService;
  t.after(async () => {
    try {
      if (http) await new Promise(resolve => http.close(resolve));
      if (settingsService) await settingsService.backfillMissingItemCodes();
    } finally {
      await mongoose.disconnect();
      daemon.kill('SIGTERM');
      await exited;
    }
  });
  process.chdir(stage);
  Object.assign(process.env, { NODE_ENV:'test', MONGODB_URI:'mongodb://127.0.0.1:'+port+'/phase1_fixture',
    REDIS_URL:'redis://127.0.0.1:1', SMTP_HOST:'127.0.0.1', SMTP_PORT:'1', SMTP_FROM:'fixture@example.test',
    JWT_SECRET:'phase1-test-fixture-secret', CORS_ORIGIN:'http://127.0.0.1', LOG_LEVEL:'error' });
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS:10000, autoCreate:false, autoIndex:false });
  assert.equal(daemon.exitCode,null);
  const migration = fileURLToPath(new URL('../dist/migrations/product-families.js',import.meta.url));
  const migrate = (...args) => execFileSync(process.execPath,[migration,...args],{encoding:'utf8'});
  const db = mongoose.connection.db;
  const root = (await db.collection('categories').insertOne({slug:'jute-bags',name:'Legacy bags',isActive:true})).insertedId;
  const tote = (await db.collection('categories').insertOne({slug:'tote-bags',name:'Old tote',isActive:true,parentCategory:root})).insertedId;
  const legacyRow = { _id:new mongoose.Types.ObjectId(), name:'Unchanged basket', sku:'LEGACY', itemCode:'LEGACY',
    category:root, subcategory:tote, isActive:false, averageRating:0,totalReviews:0, variants:[{sku:'LEGACY',stock:3,price:15}], basePrice:15 };
  await db.collection('products').insertOne(legacyRow);
  await t.test('dry run and repeated apply preserve records, hierarchy and IDs', async () => {
    migrate(); assert.equal(await db.collection('categories').countDocuments(),2);
    migrate('--apply'); const before = await db.collection('categories').find().sort({_id:1}).toArray();
    migrate('--apply'); assert.deepEqual(await db.collection('categories').find().sort({_id:1}).toArray(),before);
    assert.deepEqual(before.map(c=>c.slug).sort(), ['bags','jute-bags','jute-home-decor','rugs','seagrass-home-decor','tote-bags']);
    const { reservedSkus, ...legacy } = await db.collection('products').findOne({_id:legacyRow._id});
    assert.deepEqual(legacy,legacyRow); assert.deepEqual(reservedSkus,['LEGACY']);
    assert.equal(before.length,6); assert.equal(before.find(c=>c._id.equals(tote)).parentCategory.toString(),root.toString());
  });
  const {default:products} = await import('../dist/routes/product.routes.js');
  const {default:catalogue} = await import('../dist/routes/family-catalogue.routes.js');
  const {default:users} = await import('../dist/routes/user.routes.js');
  const {default:categories} = await import('../dist/routes/category.routes.js');
  const {default:quotations} = await import('../dist/routes/quotation.routes.js');
  const {generateToken} = await import('../dist/utils/jwt.js');
  const {errorHandler} = await import('../dist/middlewares/error-handler.js');
  const app = express(); app.use(express.json()); app.use('/products',products); app.use('/catalogue',catalogue);
  app.use('/users',users); app.use('/categories',categories); app.use('/quotations',quotations); app.use(errorHandler);
  ({settingsService} = await import('../dist/services/settings.service.js'));
  http = app.listen(0,'127.0.0.1'); await once(http,'listening');
  const request = async (path,method='GET',body,token) => {
    const response = await fetch('http://127.0.0.1:'+http.address().port+path,{method,
      headers:{'content-type':'application/json',...(token ? {authorization:'Bearer '+token} : {})},
      ...(body ? {body:JSON.stringify(body)} : {})});
    const data = await response.text();
    return {status:response.status,data:response.headers.get('content-type')?.includes('json') ? JSON.parse(data) : data};
  };
  const actor = async (role,email) => {
    const {insertedId} = await db.collection('users').insertOne({role,email,isActive:true,tokenVersion:0});
    return {id:insertedId,token:generateToken(String(insertedId),role)};
  };
  const staff = await actor('admin','admin@example.test');
  const buyer = await actor('customer','buyer@example.test');
  const other = await actor('customer','other@example.test');
  const rugs = await db.collection('categories').findOne({slug:'rugs'});
  const lang = text => Object.fromEntries(['en','es','nl','de','ar'].map(k=>[k,text]));
  const title = lang('Fixture Tote');
  const body = { name:'Fixture Tote', title, translations:{title,seoTitle:title}, category:String(root),subcategory:String(tote),
    secondaryCategoryIds:[String(rugs._id)],basePrice:10, sku:'CASE-1', itemCode:'CASE-1', images:['https://example.test/photo'],
    variants:[{sku:'CASE-1',size:'ONE',color:'Natural',colorName:lang('Natural'),stock:2,price:10,attributes:{strapLengthCm:'40'}}]};
  const create = await request('/products','POST',body,staff.token);
  assert.equal(create.status,201,JSON.stringify(create.data));
  const id = create.data.data._id;
  await t.test('admin-created SKU appears once in primary/secondary queries and SKU detail hides prices',async () => {
    for (const slug of ['tote-bags','rugs']) assert.equal((await request('/catalogue?category='+slug)).data.total,1);
    const detail = await request('/catalogue/variants/CASE-1');
    assert.equal(detail.status,200); assert.equal(detail.data.variants[0].attributes['Strap length (cm)'],'40');
    assert.doesNotMatch(JSON.stringify(detail.data),/"(?:basePrice|price|unitPrice|reservedSkus)"/i);
    assert.equal((await request('/catalogue?minPrice=4')).status,400);
    assert.equal((await request('/catalogue?attribute=strapLengthCm&value=40')).data.total,1);
  });
  await t.test('admin category counts agree with catalogue, legacy product URLs and search', async () => {
    const tree = (await request('/categories/tree','GET',undefined,staff.token)).data.data;
    const flat = nodes => nodes.flatMap(n=>[n,...flat(n.children ?? [])]);
    assert.equal(flat(tree).filter(n=>n.isCoreFamily).length,5);
    assert.equal(flat(tree).find(n=>n.slug==='tote-bags').productCount,1);
    assert.equal((await request('/products/search?search=CASE-1')).data.data.total,1);
    assert.equal((await request('/products/slug/'+create.data.data.slug)).status,200);
    assert.equal((await request('/products/by-path?path='+encodeURIComponent(create.data.data.slugPath))).status,200);
    assert.equal((await request('/catalogue/variants/LEGACY')).status,404);
  });
  if(process.env.PHASE1_ADMIN_DIST && process.env.PHASE1_CHROME) await t.test('built admin dashboard deactivation immediately withdraws the public SKU',async()=>{
    const { verifyAdminBrowser } = await import('./admin-catalogue-browser.mjs');
    await verifyAdminBrowser({api:app,token:staff.token,stage,request,id});
  });
  await t.test('normalized SKU collision blocked by API and MongoDB under concurrent inserts',async () => {
    const duplicate = await request('/products','POST',{...body,variants:[{...body.variants[0],sku:'case-1'}]},staff.token);
    assert.equal(duplicate.status,409);
    const race = key => db.collection('products').insertOne({reservedSkus:['RACE'],name:key,isActive:false});
    const results = await Promise.allSettled([race('first'),race('second')]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(results.find(r=>r.status==='rejected').reason.code,11000);
  });
  await t.test('invalid rug choice rejected and draft hidden from public endpoints',async () => {
    const invalid = {...body,category:String(rugs._id),subcategory:null,secondaryCategoryIds:[],
      variants:[{...body.variants[0],attributes:{shape:'Unsupported'}}]};
    assert.equal((await request('/products','POST',invalid,staff.token)).status,400);
    assert.equal((await request('/products/'+id,'PATCH',{lifecycle:'draft'},staff.token)).status,200);
    assert.equal((await request('/catalogue?search=CASE-1')).data.total,0);
    assert.equal((await request('/catalogue/variants/CASE-1')).status,404);
    assert.equal((await request('/products/'+id,'PATCH',{lifecycle:'published'},staff.token)).status,200);
  });
  await t.test('invalid partial moves fail; publication and reassignments are visible on next read',async () => {
    assert.equal((await request('/products/'+id,'PATCH',{category:String(rugs._id)},staff.token)).status,400);
    const moved = await request('/products/'+id,'PATCH',{category:String(rugs._id),subcategory:null,secondaryCategoryIds:[]},staff.token);
    assert.equal(moved.status,200,JSON.stringify(moved.data));
    assert.equal((await request('/catalogue?category=tote-bags')).data.total,0);
    await request('/products/'+id,'PATCH',{lifecycle:'archived'},staff.token);
    assert.equal((await request('/catalogue/variants/CASE-1')).status,404);
    assert.equal((await request('/products/'+id)).status,404);
    assert.equal((await request('/products?includeInactive=true')).data.data.total,0);
    assert.equal((await request('/products/'+id,'GET',undefined,staff.token)).status,200);
    await request('/products/'+id,'PATCH',{lifecycle:'published'},staff.token);
    assert.equal((await request('/catalogue/variants/CASE-1')).status,200);
  });
  await t.test('CSV preflight writes nothing, duplicate SKU is reported, non-admin import is denied', async () => {
    const csv='name,sku,category,image,basePrice\nFixture,CASE-2,rugs,https://example.test/img,12';
    const preview = await request('/products/import-csv','POST',{csv},staff.token);
    assert.equal(preview.data.data[0].status,'ready');
    assert.equal(await db.collection('products').countDocuments({sku:'CASE-2'}),0);
    assert.equal((await request('/products/import-csv','POST',{csv:csv.replace('CASE-2','case-1')},staff.token)).data.data[0].status,'error');
    assert.equal((await request('/products/import-csv','POST',{csv,apply:true},other.token)).status,403);
  });
  if (process.env.PHASE1_TEST_FRONTEND) await t.test('built storefront renders catalogue, SKU and Spanish controls from Express', async () => {
    const front = process.env.PHASE1_TEST_FRONTEND;
    const socket = net.createServer().listen(0,'127.0.0.1'); await once(socket,'listening');
    const webPort = socket.address().port; await new Promise(r=>socket.close(r));
    const server = spawn(process.execPath,[join(front,'node_modules/next/dist/bin/next'),'start','-H','127.0.0.1','-p',String(webPort)],{
      cwd:front,stdio:['ignore','ignore','pipe'],env:{...process.env,NODE_ENV:'production',API_BASE_URL:'http://127.0.0.1:'+http.address().port}});
    let serverErrors = '';
    server.stderr.on('data', chunk => { serverErrors = (serverErrors + chunk).slice(-3000); });
    const stopped = once(server,'exit');
    try {
      const base='http://127.0.0.1:'+webPort;
      let page;
      for(let i=0;i<80;i++){
        try {page=await fetch(base+'/catalogue?category=rugs');break;} catch {await new Promise(r=>setTimeout(r,150));}
      }
      assert.equal(page?.status,200,serverErrors);
      const html=await page.text(); assert.match(html,/Fixture Tote/); assert.match(html,/href="\/catalogue\/variants\/CASE-1"/);
      const detail=await fetch(base+'/catalogue/variants/CASE-1',{headers:{cookie:'lang=es'}});
      assert.equal(detail.status,200,serverErrors); const detailHtml=await detail.text(); assert.match(detailHtml,/Fixture Tote/); assert.match(detailHtml,/Catálogo/);
    } finally { server.kill('SIGTERM'); await stopped; }
  });
  await t.test('buyer pricing ignores supplied price; private PDF and submit require ownership', async () => {
    const quote = await request('/quotations','POST',{client:{name:'Buyer',email:'buyer@example.test'},items:[{product:id,quantity:1,unitPrice:0}],status:'draft'},buyer.token);
    assert.equal(quote.status,201,JSON.stringify(quote.data));
    assert.equal(quote.data.data.items[0].unitPrice,10);
    const path='/quotations/'+quote.data.data._id;
    for (const [token,status] of [[undefined,401],[other.token,403]]) {
      assert.equal((await request(path+'/pdf','GET',undefined,token)).status,status);
      assert.equal((await request(path+'/submit','POST',{},token)).status,status);
    }
    assert.equal((await request(path+'/pdf','GET',undefined,buyer.token)).status,200);
  });
});

test('rehearse migration with the supplied inventory IDs in a fresh database', {skip:!process.env.PHASE1_TEST_INVENTORY}, async t => {
  const fs = await import('node:fs/promises');
  const fixture = mongoose.mongo.BSON.EJSON.parse(await fs.readFile(process.env.PHASE1_TEST_INVENTORY,'utf8'));
  const stage = await mkdtemp(join(tmpdir(),'jute-inventory-'));
  const socket = net.createServer().listen(0,'127.0.0.1');
  await once(socket,'listening'); const port=socket.address().port; await new Promise(r=>socket.close(r));
  const daemon=spawn(process.env.MONGOD_BIN,['--dbpath',stage,'--port',String(port),'--bind_ip','127.0.0.1','--nounixsocket','--logpath',join(stage,'mongo.log')],{stdio:'ignore'});
  const exited=once(daemon,'exit');
  t.after(async()=>{await mongoose.disconnect();daemon.kill('SIGTERM');await exited;});
  const uri='mongodb://127.0.0.1:'+port+'/inventory_fixture';
  await mongoose.connect(uri,{autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:10000});
  const db=mongoose.connection.db;
  const cats=db.collection('categories'), products=db.collection('products');
  await cats.insertMany(fixture.categories); await products.insertMany(fixture.products);
  const originalCats=await cats.find().sort({_id:1}).toArray(), originalProducts=await products.find().sort({_id:1}).toArray();
  const migrate=()=>execFileSync(process.execPath,[fileURLToPath(new URL('../dist/migrations/product-families.js',import.meta.url)),'--apply'],{env:{...process.env,MONGODB_URI:uri},encoding:'utf8'});
  migrate();
  const afterCats=await cats.find().sort({_id:1}).toArray(), afterProducts=await products.find().sort({_id:1}).toArray();
  for (const before of originalCats) {
    const after=afterCats.find(c=>c._id.equals(before._id));
    assert.ok(after); for (const key of Object.keys(before)) assert.deepEqual(after[key],before[key]);
  }
  assert.deepEqual(afterProducts.map(({reservedSkus,...record})=>record),originalProducts);
  assert.equal(afterCats.filter(c=>['bags','tote-bags','rugs','jute-home-decor','seagrass-home-decor'].includes(c.slug)).length,5);
  migrate();assert.deepEqual(await cats.find().sort({_id:1}).toArray(),afterCats);
  assert.deepEqual(await products.find().sort({_id:1}).toArray(),afterProducts);
});
