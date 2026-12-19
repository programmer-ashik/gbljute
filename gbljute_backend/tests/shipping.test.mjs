import test from 'node:test';
import assert from 'node:assert/strict';

const { portChargeLines } = await import('../dist/utils/port-charges.js');
const { cartonCbm, cartonsFor, productCartonOptions } = await import('../dist/utils/carton.js');

const charges = [
  { label: { en: 'Documentation' }, basis: 'shipment', amount: 50 },
  { label: { en: 'Handling' }, basis: 'cbm', amount: 4.5 },
  { label: { en: 'Labelling' }, basis: 'carton', amount: 0.25 },
  { label: { en: 'THC 20ft' }, basis: 'twentyFoot', amount: 120 },
  { label: { en: 'THC 40ft HC' }, basis: 'fortyHighCube', amount: 180 },
];

test('carton CBM is L × W × H ÷ 1,000,000', () => {
  assert.equal(cartonCbm({ lengthCm: 60, widthCm: 40, heightCm: 50 }), 0.12);
});

test('cartons round up', () => {
  assert.equal(cartonsFor(101, { pcsPerCarton: 50 }), 3);
  assert.equal(cartonsFor(100, { pcsPerCarton: 50 }), 2);
  assert.equal(cartonsFor(0, { pcsPerCarton: 50 }), 0);
});

test('carton options: default first, box size as fallback, none without data', () => {
  const opts = productCartonOptions({
    cartonOptions: [
      { key: 'small', lengthCm: 40, widthCm: 30, heightCm: 30, pcsPerCarton: 25 },
      { key: 'large', lengthCm: 60, widthCm: 40, heightCm: 50, pcsPerCarton: 50, isDefault: true },
    ],
  });
  assert.deepEqual(opts.map((o) => o.key), ['large', 'small']);
  const fallback = productCartonOptions({ boxSize: { length: 50, width: 40, height: 30 }, unitsPerBox: 20 });
  assert.equal(fallback[0].key, 'standard');
  assert.equal(fallback[0].pcsPerCarton, 20);
  assert.deepEqual(productCartonOptions({}), []);
});

test('LCL pays shipment, CBM and carton charges but no container charge', () => {
  const { lines, total } = portChargeLines(charges, { cbm: 3.2, cartons: 40, plan: { type: 'lcl', count: 1 } });
  assert.deepEqual(lines.map((l) => l.basis), ['shipment', 'cbm', 'carton']);
  assert.equal(total, 50 + 14.4 + 10);
});

test('container charges count only containers of the chosen type', () => {
  const { lines, total } = portChargeLines(charges, { cbm: 130, cartons: 1000, plan: { type: 'fortyHighCube', count: 2 } });
  const hc = lines.find((l) => l.basis === 'fortyHighCube');
  assert.equal(hc.quantity, 2);
  assert.equal(hc.total, 360);
  assert.equal(lines.some((l) => l.basis === 'twentyFoot'), false);
  assert.equal(total, 50 + 585 + 250 + 360);
});

test('no plan means no container charges', () => {
  const { lines } = portChargeLines(charges, { cbm: 1, cartons: 5 });
  assert.equal(lines.some((l) => ['twentyFoot', 'fortyHighCube'].includes(l.basis)), false);
});
