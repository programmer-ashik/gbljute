import test from 'node:test';
import assert from 'node:assert/strict';

const { setPieceRows, setContentsShort } = await import('../dist/utils/set-contents.js');
const { inlineImages } = await import('../dist/services/catalogue-editorial-pdf.service.js');

const fruitBowls = { nested: true, pieces: [
  { name: 'large', quantity: 1, widthCm: 30, heightCm: 12, depthCm: 30 },
  { name: 'medium', quantity: 1, widthCm: 25, heightCm: 10, depthCm: 25 },
  { name: 'small', quantity: 1, widthCm: 20, heightCm: 8, depthCm: 20, weightKg: 0.3 },
] };

test('a set gives one table row per piece: L, M, S with its own size', () => {
  const rows = setPieceRows(fruitBowls, 'en');
  assert.deepEqual(rows.map((row) => row.size), ['L', 'M', 'S']);
  assert.deepEqual([rows[0].widthCm, rows[0].heightCm, rows[0].depthCm], [30, 12, 30]);
  assert.equal(rows[0].weightKg, undefined);
  assert.equal(rows[2].weightKg, 0.3);
  assert.equal(setContentsShort(fruitBowls, 'en'), 'Set of 3, nested');
  assert.equal(setContentsShort(fruitBowls, 'es'), 'Juego de 3, encajables');
});

test('own piece names keep their wording and show the quantity; no sizes are invented', () => {
  const rows = setPieceRows({ nested: true, pieces: [
    { name: 'custom', label: 'Tray', quantity: 1, widthCm: 50, heightCm: 15, depthCm: 40 },
    { name: 'custom', label: 'Basket', quantity: 4 },
  ] }, 'de');
  assert.deepEqual(rows.map((row) => row.size), ['Tray', 'Basket × 4']);
  assert.equal(rows[1].widthCm, undefined);
});

test('not a set: no piece rows and no short line', () => {
  assert.deepEqual(setPieceRows(null), []);
  assert.deepEqual(setPieceRows({ nested: false, pieces: [{ name: 'piece', quantity: 1 }] }), []);
  assert.equal(setContentsShort(undefined), '');
});

test('PDF photos: a missing extra photo is left out, a missing main photo gets the placeholder', async () => {
  const html = '<figure class="p-main"><img src="http://not-allowed.test/a.jpg" alt=""></figure>'
    + '<div class="p-thumbs"><figure><img data-optional src="http://not-allowed.test/b.jpg" alt=""></figure></div>';
  const out = await inlineImages(html, '<div class="placeholder">PH</div>');
  assert.match(out, /<figure class="p-main"><div class="placeholder">PH<\/div><\/figure>/);
  assert.doesNotMatch(out, /p-thumbs|b\.jpg/);
});
