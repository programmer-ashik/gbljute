import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PassThrough } from 'node:stream';
import { writeFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

test('additive 20-product seed and catalogue PDF on disposable MongoDB', { timeout: 120000 }, async () => {
  const mongod = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  const uri = mongod.getUri('catalogue_preview');
  const env = { ...process.env, NODE_ENV: 'test', MONGODB_URI: uri,
    JWT_SECRET: 'catalogue-preview-only-secret', CORS_ORIGIN: 'http://127.0.0.1',
    SMTP_HOST: '127.0.0.1', SMTP_FROM: 'fixture@example.test', REDIS_URL: 'redis://127.0.0.1:1' };
  try {
    const runSeed = async () => (await promisify(execFile)(process.execPath, ['--import', 'tsx', 'src/seed/catalogue-preview.ts'], { env, timeout: 30000 })).stdout;
    assert.match(await runSeed(), /20 demo products/);
    assert.match(await runSeed(), /20 demo products/);
    process.env.MONGODB_URI = uri;
    process.env.NODE_ENV = 'test';
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, autoIndex: false });
    const { Product } = await import('../dist/models/product.model.js');
    const { AppSettings, defaultAppSettings, defaultCataloguePdfTemplate } = await import('../dist/models/settings.model.js');
    const { readCatalogueTemplate } = await import('../dist/services/catalogue-template.service.js');
    const { readCatalogue } = await import('../dist/services/family-catalogue.service.js');
    const { streamFamilyCataloguePdf } = await import('../dist/services/family-catalogue-pdf.service.js');
    assert.equal(await Product.collection.countDocuments({ csvImportKey: /^catalogue-preview-/ }), 20);
    await AppSettings.create({ ...defaultAppSettings(), cataloguePdfTemplate: {
      ...defaultCataloguePdfTemplate(), coverTitle: 'Fixture Cover', backTitle: 'Fixture Back',
    } });
    const template = await readCatalogueTemplate();
    assert.equal(template.coverTitle, 'Fixture Cover');
    assert.equal(template.backTitle, 'Fixture Back');
    const listing = await readCatalogue({ sort: 'name', page: 1, limit: 60 }, 'en');
    assert.equal(listing.total, 20);
    assert.deepEqual(Object.values(listing.familyCounts).sort(), [4, 4, 4, 4, 4]);
    assert.equal(listing.data.flatMap(row => row.variants).length, 20);
    assert.ok(listing.data.every(row => row.itemCode?.startsWith('TEST-')));
    assert.ok(listing.data.every(row => row.variants.every(variant => variant.stockStatus === 'in_stock' && Array.isArray(variant.images))));
    assert.doesNotMatch(JSON.stringify(listing), /"price"|priceCode/);
    const filtered = await readCatalogue({ sort: 'name', page: 1, limit: 60, category: 'rugs', search: 'TEST-RUG' }, 'en');
    assert.equal(filtered.total, 4);
    const render = async (category, sku) => {
      const response = new PassThrough();
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.set = () => response;
      const finished = new Promise((resolve, reject) => { response.on('end', resolve); response.on('error', reject); });
      await streamFamilyCataloguePdf(response, 'en', category, sku);
      await finished;
      return Buffer.concat(chunks);
    };
    const full = await render();
    assert.match(full.toString('latin1'), /^%PDF-/);
    assert.equal((full.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length, 6);
    if (process.env.CATALOGUE_PREVIEW_OUTPUT) writeFileSync(process.env.CATALOGUE_PREVIEW_OUTPUT, full);
    const rugs = await render('rugs');
    assert.equal((rugs.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length, 4);
    const sku = await render(undefined, 'TEST-BAG-001');
    assert.equal((sku.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length, 4);
    const { Category } = await import('../dist/models/category.model.js');
    const { readEditorialPages, updateEditorialConfig } = await import('../dist/services/catalogue-editorial.service.js');
    const { buildEditorialHtml } = await import('../dist/services/catalogue-editorial-html.service.js');
    const { renderEditorialPdf } = await import('../dist/services/catalogue-editorial-pdf.service.js');
    const bagCategory = await Category.findOne({ slug: 'bags' });
    await Category.updateOne({ _id: bagCategory._id }, { $set: { heroSection: { title: 'Bags Cover', subtitle: '', description: '', imageUrl: '', enabled: true } } });
    const subcategory = await Category.create({ name: 'Drawstring Bags', slug: 'drawstring-bags', parentCategory: bagCategory._id,
      heroSection: { title: 'Drawstring Bags', subtitle: 'New section', description: 'Fixture hero', imageUrl: '', enabled: true } });
    const childCategory = await Category.create({ name: 'Small Drawstring Bags', slug: 'small-drawstring-bags', parentCategory: subcategory._id });
    await Product.updateOne({ 'variants.sku': 'TEST-BAG-001' }, { $set: { subcategory: subcategory._id } });
    await Product.updateOne({ 'variants.sku': 'TEST-BAG-002' }, { $set: { subcategory: childCategory._id } });
    const editorial = await readEditorialPages('en');
    assert.equal(editorial.total, 20);
    assert.ok(editorial.categories.some(row => row.slug === 'bags' && row.heroSection.title === 'Bags Cover'));
    assert.ok(editorial.categories.every(row => row.slug !== 'drawstring-bags' && row.slug !== 'small-drawstring-bags'));
    assert.equal(editorial.products.filter(row => row.bookCategory === 'bags').length, 4);
    assert.deepEqual(editorial.products.filter(row => ['TEST-BAG-001', 'TEST-BAG-002'].some(sku => row.variants.some(variant => variant.sku === sku))).map(row => row.bookCategory), ['bags', 'bags']);
    const html = buildEditorialHtml(editorial);
    assert.ok(html.indexOf('class="sheet hero"') < html.indexOf('TEST-BAG-001'));
    assert.doesNotMatch(html, /priceCode|P-\d{5}/);
    const updated = await updateEditorialConfig({ ...editorial.config, cover: { ...editorial.config.cover, mainTitle: 'Fixture Collection' } });
    assert.equal(updated.cover.mainTitle, 'Fixture Collection');
    const selected = await readEditorialPages('en', 'bags');
    assert.equal(selected.total, 4);
    assert.equal(selected.categories.length, 1);
    assert.equal(selected.categories[0].slug, 'bags');
    assert.equal(selected.products.filter(row => row.bookCategory === 'bags').length, 4);
    assert.equal((buildEditorialHtml(selected).match(/class="sheet hero"/g) ?? []).length, 1);
    assert.equal(selected.config.cover.mainTitle, 'Fixture Collection');
    await Category.updateOne({ _id: bagCategory._id }, { $set: { 'translations.es.name': 'Bolsos' } });
    const localized = await readEditorialPages('es', 'bags');
    assert.equal(localized.categories[0].name, 'Bolsos');
    if (process.env.CHROME_EXECUTABLE_PATH) {
      const printable = await renderEditorialPdf('en', 'bags');
      assert.match(printable.toString('latin1'), /^%PDF-/);
      assert.equal((printable.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length, 5);
    }

  } finally {
    await mongoose.disconnect();
    await mongod.stop();
  }
});
