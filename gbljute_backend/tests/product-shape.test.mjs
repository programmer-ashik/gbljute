import test from 'node:test';
import assert from 'node:assert/strict';
import { formatShapeSize, productShape, shapeSizeLabel, sizeOf } from '../dist/utils/product-shape.js';

test('shape defaults come from the category path; the admin choice wins', () => {
  assert.equal(productShape(undefined, ['sea-grass', 'storage-baskets']), 'round');
  assert.equal(productShape(undefined, ['sea-grass', 'trays']), 'box');
  assert.equal(productShape(undefined, ['sea-grass', 'beach-bags-1']), 'bag');
  assert.equal(productShape(undefined, ['jute-bags', 'ladies-handbags']), 'bag');
  assert.equal(productShape(undefined, ['home-lifestyle-decor', 'floor-coverings', 'jute-area-rugs']), 'flat');
  assert.equal(productShape(null, ['gardening-industrial-supplies', 'garden-jute-twine-plant-tie-cord']), 'box');
  assert.equal(productShape('round', ['sea-grass', 'trays']), 'round');
});

test('sizes are written per shape, only from stored numbers', () => {
  assert.equal(formatShapeSize('round', { w: 33, h: 30, d: 33 }, 'en'), 'Ø 33 × H 30 cm');
  assert.equal(formatShapeSize('box', { w: 40, h: 25, d: 30 }, 'de'), 'L 40 × B 30 × H 25 cm');
  assert.equal(formatShapeSize('bag', sizeOf({ dimensions: 'D:40x58' }), 'en'), 'W 40 × H 58 cm');
  assert.equal(formatShapeSize('bag', { w: 38, h: 42, d: 12.5 }, 'es'), 'An 38 × Al 42 × F 12,5 cm');
  assert.equal(formatShapeSize('flat', { w: 45, h: 32, d: 0.4 }, 'nl'), '45 × 32 cm');
  assert.equal(formatShapeSize('round', {}, 'en'), '');
  assert.equal(shapeSizeLabel('round', 'en'), 'Diameter × height');
});

test('the old "34x60-cm" placeholder counts as no size', async () => {
  const { isPlaceholderSize } = await import('../dist/utils/product-shape.js');
  for (const text of ['34x60-cm', '34x60 cm', 'D:34x60', '34 × 60 cm']) assert.equal(isPlaceholderSize(text), true, text);
  for (const text of ['34x60x10 cm', '45x32-cm', '', undefined]) assert.equal(isPlaceholderSize(text), false, String(text));
  assert.deepEqual(sizeOf({ dimensions: '34x60-cm' }), {});
  assert.equal(formatShapeSize('flat', sizeOf({ dimensions: '34x60-cm' }), 'en'), '');
  assert.equal(formatShapeSize('flat', sizeOf({ widthCm: 90, heightCm: 90, depthCm: 2 }), 'en'), '90 × 90 cm');
});
