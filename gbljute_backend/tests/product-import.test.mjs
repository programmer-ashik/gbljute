import test from 'node:test';
import assert from 'node:assert/strict';

const {
  normalizeImportHeader, parseSetPieces, groupImportRows, buildImportProduct, importNumber, AUTO_CODE, ImportRowError,
} = await import('../dist/utils/product-import.js');
const { createProductSchema } = await import('../dist/validations/product.validation.js');

const CAT = { category: '6b243c7d355782cd3946e900' };
const row = (n, values) => ({ row: n, values });
const one = (values) => groupImportRows([row(2, values)])[0];

test('template headers map to column keys', () => {
  assert.equal(normalizeImportHeader('Product group'), 'group');
  assert.equal(normalizeImportHeader('Product name*'), 'name');
  assert.equal(normalizeImportHeader('Price (EUR)*'), 'price');
  assert.equal(normalizeImportHeader('Carton L (cm)'), 'cartonl');
  assert.equal(normalizeImportHeader('Weight (g)'), 'weight');
  assert.equal(normalizeImportHeader('Color'), 'colour');
  assert.equal(normalizeImportHeader('Something else'), null);
});

test('numbers accept decimal commas and reject text', () => {
  assert.equal(importNumber('12,5', 'Price'), 12.5);
  assert.equal(importNumber('', 'Price'), undefined);
  assert.throws(() => importNumber('abc', 'Price'), ImportRowError);
  assert.throws(() => importNumber('1.5', 'MOQ', { integer: true }), /whole number/);
});

test('set pieces: short names, own names, sizes and weight', () => {
  assert.deepEqual(parseSetPieces('1 L 40x30x25 1.2kg; 1 M 33x25x21; 1 S'), [
    { name: 'large', quantity: 1, widthCm: 40, heightCm: 30, depthCm: 25, weightKg: 1.2 },
    { name: 'medium', quantity: 1, widthCm: 33, heightCm: 25, depthCm: 21 },
    { name: 'small', quantity: 1 },
  ]);
  assert.deepEqual(parseSetPieces('6 Placemat 45 x 32 x 0,5 cm'), [
    { name: 'custom', label: 'Placemat', quantity: 6, widthCm: 45, heightCm: 32, depthCm: 0.5 },
  ]);
  assert.throws(() => parseSetPieces('L 40x30'), /quantity/);
});

test('rows with the same group become one product with variants; empty SKUs get the auto code', () => {
  const groups = groupImportRows([
    row(2, { group: 'TOTE-A', name: 'Market tote', price: '3.2', colour: 'Natural', photos: 'https://x.test/a.jpg', width: '38', height: '42' }),
    row(3, { group: 'tote-a', colour: 'Black', variantprice: '3,4', photos: 'https://x.test/b.jpg', sku: 'TOTE-BLK' }),
    row(4, { name: 'Solo mat', price: '5', photos: 'https://x.test/c.jpg' }),
  ]);
  assert.equal(groups.length, 2);
  const tote = buildImportProduct(groups[0], CAT);
  assert.equal(tote.variants.length, 2);
  assert.equal(tote.variants[0].sku, AUTO_CODE);
  assert.equal(tote.variants[0].itemCode, AUTO_CODE);
  assert.equal(tote.variants[0].widthCm, 38);
  assert.equal(tote.variants[0].depthCm, undefined, 'no depth given, none invented');
  assert.equal(tote.variants[1].sku, 'TOTE-BLK');
  assert.equal(tote.variants[1].price, 3.4);
  assert.deepEqual(tote.images, ['https://x.test/a.jpg', 'https://x.test/b.jpg']);
  assert.equal(tote.lifecycle, 'draft');
  assert.ok(createProductSchema.safeParse({ body: tote }).success);

  const mat = buildImportProduct(groups[1], CAT);
  assert.equal(mat.variants, undefined);
  assert.equal(mat.widthCm, undefined);
  assert.equal(mat.sku, AUTO_CODE);
  assert.ok(createProductSchema.safeParse({ body: mat }).success);
});

test('a set product carries its set contents and counts per set', () => {
  const body = buildImportProduct(one({
    name: 'Seagrass planter set', price: '9.5', unittype: 'Set', setpieces: '1 L 40x30x25; 1 M 33x25x21; 1 S 26x20x17',
    nestedset: 'yes', moq: '100', unitspercarton: '20', cartonl: '42', cartonw: '42', cartonh: '30', photos: 'https://x.test/p.jpg',
  }), CAT);
  assert.equal(body.unitType, 'set');
  assert.equal(body.setContents.nested, true);
  assert.equal(body.setContents.pieces.length, 3);
  assert.deepEqual(body.boxSize, { length: 42, width: 42, height: 30 });
  assert.equal(body.minimumOrderQty, 100);
  assert.equal(body.cbmPerUnit, undefined);
  assert.ok(createProductSchema.safeParse({ body }).success);
});

test('readable errors for missing or inconsistent cells', () => {
  assert.throws(() => buildImportProduct(one({ name: 'Bag', photos: 'https://x.test/a.jpg' }), CAT), /Price/);
  assert.throws(() => buildImportProduct(one({ name: 'Bag', price: '2' }), CAT), /photo/);
  assert.throws(() => buildImportProduct(one({ name: 'Bag', price: '2', photos: 'https://x.test/a.jpg', cartonl: '40' }), CAT), /L, W and H/);
  assert.throws(() => buildImportProduct(one({ name: 'Bag', price: '2', photos: 'https://x.test/a.jpg', unittype: 'set' }), CAT), /Set pieces/);
  assert.throws(() => buildImportProduct(one({ name: 'Bag', price: '2', photos: 'https://x.test/a.jpg', unittype: 'box' }), CAT), /piece, set or dozen/);
  const twoRows = groupImportRows([
    row(2, { group: 'G', name: 'Bag', price: '2', photos: 'https://x.test/a.jpg', colour: 'Natural' }),
    row(3, { group: 'G' }),
  ])[0];
  assert.throws(() => buildImportProduct(twoRows, CAT), /Row 3: Colour/);
});

test('CBM per carton becomes CBM per unit and needs units per carton', () => {
  const body = buildImportProduct(one({ name: 'Fruit bowl set', price: '3', unitspercarton: '8', cbmpercarton: '0,095', photos: 'https://x.test/a.jpg' }), CAT);
  assert.equal(body.cbmPerUnit, 0.011875);
  assert.ok(createProductSchema.safeParse({ body }).success);
  assert.equal(normalizeImportHeader('CBM per carton'), 'cbmpercarton');
  assert.throws(() => buildImportProduct(one({ name: 'Bowl', price: '3', cbmpercarton: '0.1', photos: 'https://x.test/a.jpg' }), CAT), /Units per carton/);
});

test('Volume discounts "no" gives one 0% tier and no full-carton discount; empty keeps the shop defaults', () => {
  const off = buildImportProduct(one({ name: 'Tray', price: '3', unitspercarton: '8', volumediscounts: 'no', photos: 'https://x.test/a.jpg' }), CAT);
  assert.deepEqual(off.volumeTiers, [{ minQty: 1, maxQty: null, discountPct: 0 }]);
  assert.deepEqual(off.boxPricing, { unitsPerBox: 8, extraDiscountPct: 0 });
  assert.ok(createProductSchema.safeParse({ body: off }).success);
  assert.equal(normalizeImportHeader('Volume discounts'), 'volumediscounts');
  const unset = buildImportProduct(one({ name: 'Tray', price: '3', photos: 'https://x.test/a.jpg' }), CAT);
  assert.equal(unset.volumeTiers, undefined);
  assert.equal(unset.boxPricing, undefined);
  assert.throws(() => buildImportProduct(one({ name: 'Tray', price: '3', volumediscounts: 'maybe', photos: 'https://x.test/a.jpg' }), CAT), /Volume discounts/);
});

test('GSM column sets the fabric weight; empty leaves it out', () => {
  const bag = buildImportProduct(one({ name: 'Jute tote', price: '2', gsm: '170', photos: 'https://x.test/a.jpg' }), CAT);
  assert.equal(bag.gsm, 170);
  assert.ok(createProductSchema.safeParse({ body: bag }).success);
  assert.equal(normalizeImportHeader('GSM (g/m²)'), 'gsm');
  assert.equal(normalizeImportHeader('Fabric weight (g/m²)'), 'gsm');
  const basket = buildImportProduct(one({ name: 'Seagrass basket', price: '2', photos: 'https://x.test/a.jpg' }), CAT);
  assert.equal('gsm' in basket, false);
  assert.throws(() => buildImportProduct(one({ name: 'Bag', price: '2', gsm: '170gr', photos: 'https://x.test/a.jpg' }), CAT), /GSM is not a number/);
  assert.throws(() => buildImportProduct(one({ name: 'Bag', price: '2', gsm: '9000', photos: 'https://x.test/a.jpg' }), CAT), /too large/);
});

test('Shape column accepts round, box, bag or flat; empty uses the category default', () => {
  const bucket = buildImportProduct(one({ name: 'Seagrass bucket', price: '2', shape: 'Round', photos: 'https://x.test/a.jpg' }), CAT);
  assert.equal(bucket.shape, 'round');
  assert.ok(createProductSchema.safeParse({ body: bucket }).success);
  assert.equal(normalizeImportHeader('Shape'), 'shape');
  const plain = buildImportProduct(one({ name: 'Seagrass tray', price: '2', photos: 'https://x.test/a.jpg' }), CAT);
  assert.equal('shape' in plain, false);
  assert.throws(() => buildImportProduct(one({ name: 'Bag', price: '2', shape: 'oval', photos: 'https://x.test/a.jpg' }), CAT), /round, box, bag or flat/);
});
