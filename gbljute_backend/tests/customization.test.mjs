import test from 'node:test';
import assert from 'node:assert/strict';

process.env.CLOUDINARY_CLOUD_NAME = 'gbl-test';
const { effectiveModules, normalizeCustomSpec, isOwnUploadUrl } = await import('../dist/utils/customization.js');
const { CUSTOMIZATION_MODULES } = await import('../dist/constants/customization.js');

const label = (en) => ({ en });
const FILE = 'https://res.cloudinary.com/gbl-test/image/upload/v1/designs/logo.png';
const printOptions = [
  { key: 'screen-print', label: label('Screen print'), extraPrice: 0.4, active: true },
  { key: 'embroidery', label: label('Embroidery'), extraPrice: null, active: true },
  { key: 'laminated', label: label('Laminated'), extraPrice: 0.2, active: false },
];
const bag = (overrides = {}) => ({
  isCustomizable: true,
  customization: {
    enabled: true,
    preset: 'jute-bag',
    estimateEnabled: true,
    sides: [{ key: 'front', label: label('Front'), extraPrice: 0.35 }],
    colours: [{ key: 'natural', label: label('Natural'), extraPrice: 0 }, { key: 'red', label: label('Red'), extraPrice: null }],
    materials: [{ key: 'laminated', label: label('Laminated jute'), extraPrice: 0.3 }],
    parts: [{ key: 'handles', label: label('Handles'), choices: [{ key: 'rope', label: label('Rope'), extraPrice: 0.15 }] }],
    sizeLimits: { minCm: 10, maxCm: 80 },
    ...overrides,
  },
});
const run = (product, spec) => normalizeCustomSpec(product, printOptions, spec);
const code = (fn) => {
  try {
    fn();
  } catch (error) {
    return error.code;
  }
  return 'NO_ERROR';
};

test('presets open the agreed modules; older products keep print only', () => {
  assert.deepEqual(effectiveModules(bag()), [...CUSTOMIZATION_MODULES]);
  assert.deepEqual(effectiveModules({ isCustomizable: true, customization: { preset: 'seagrass' } }), ['colour', 'requirement', 'proposal']);
  assert.deepEqual(effectiveModules({ isCustomizable: true, customization: { preset: 'jute-rug' } }), ['size', 'colour', 'attachment', 'requirement', 'proposal']);
  assert.deepEqual(effectiveModules({ isCustomizable: true, customization: { preset: 'custom', modules: ['proposal', 'colour'] } }), ['colour', 'proposal']);
  assert.deepEqual(effectiveModules({ isCustomizable: true, customization: { enabled: true } }), ['print']);
  assert.deepEqual(effectiveModules({ customization: { enabled: true } }), ['print']);
  assert.deepEqual(effectiveModules({ isCustomizable: false, customization: { enabled: true, preset: 'jute-bag' } }), []);
});

test('priced choices give an estimate; a choice without a rule means price on request', () => {
  const priced = run(bag(), { colour: { key: 'natural' }, material: { key: 'laminated' }, parts: [{ part: 'handles', choice: 'rope' }], print: { method: 'screen-print', sides: ['front'] } });
  assert.equal(priced.extraPerUnit, 0.85);
  assert.equal(priced.branded, true);
  assert.deepEqual(priced.modules, ['colour', 'material', 'parts', 'print']);
  assert.equal(priced.spec.colour.label.en, 'Natural');

  assert.equal(run(bag(), { colour: { key: 'red' } }).extraPerUnit, null, 'colour without a price rule');
  assert.equal(run(bag(), { print: { method: 'embroidery' } }).extraPerUnit, null, 'print method without a price rule');
  assert.equal(run(bag(), { print: { method: 'other', other: 'Heat transfer' } }).extraPerUnit, null, 'own print method');
  assert.equal(run(bag(), { size: { length: 40, width: 30 } }).extraPerUnit, null, 'own size');
  assert.equal(run(bag(), { requirement: 'Gold thread' }).extraPerUnit, null, 'free text');
  assert.equal(run(bag({ estimateEnabled: false }), { colour: { key: 'natural' } }).extraPerUnit, null, 'estimate switched off');
});

test('a target price alone is not a customization', () => {
  const result = run(bag(), { proposalPrice: 2.456 });
  assert.equal(result.customized, false);
  assert.equal(result.extraPerUnit, 0);
  assert.equal(result.spec.proposalPrice, 2.46);
  assert.equal(run(bag(), {}), null);
  assert.equal(run(bag(), undefined), null);
});

test('modules and options the product does not offer are refused', () => {
  const seagrass = { isCustomizable: true, customization: { preset: 'seagrass', colours: [{ key: 'natural', label: label('Natural') }] } };
  assert.equal(code(() => run(seagrass, { print: { method: 'screen-print' } })), 'CUSTOMIZATION_INVALID');
  assert.equal(code(() => run(seagrass, { colour: { key: 'natural' } })), 'NO_ERROR');
  assert.equal(code(() => run(bag(), { colour: { key: 'purple' } })), 'CUSTOMIZATION_INVALID');
  assert.equal(code(() => run(bag(), { print: { method: 'laminated' } })), 'CUSTOMIZATION_INVALID', 'inactive print option');
  assert.equal(code(() => run(bag({ printOptionKeys: ['embroidery'] }), { print: { method: 'screen-print' } })), 'CUSTOMIZATION_INVALID', 'not allowed on this product');
  assert.equal(code(() => run(bag(), { print: { method: 'screen-print', sides: ['inside'] } })), 'CUSTOMIZATION_INVALID');
  assert.equal(code(() => run(bag(), { print: { method: 'other' } })), 'CUSTOMIZATION_INVALID', 'other needs a description');
  assert.equal(code(() => run(bag(), { size: { length: 5 } })), 'CUSTOMIZATION_INVALID', 'below the minimum');
  assert.equal(code(() => run(bag(), { size: { length: 120 } })), 'CUSTOMIZATION_INVALID', 'above the maximum');
  assert.equal(code(() => run(bag(), { parts: [{ part: 'zipper', choice: 'metal' }] })), 'CUSTOMIZATION_INVALID');
  assert.equal(code(() => run(bag(), { parts: [{ part: 'handles', choice: 'rope' }, { part: 'handles', choice: 'rope' }] })), 'CUSTOMIZATION_INVALID');
  assert.equal(code(() => run({ isCustomizable: false }, { colour: { key: 'natural' } })), 'CUSTOMIZATION_INVALID');
});

test('files must come from our own upload service', () => {
  assert.equal(isOwnUploadUrl(FILE), true);
  assert.equal(isOwnUploadUrl('https://res.cloudinary.com/someone-else/image/upload/x.png'), false);
  assert.equal(isOwnUploadUrl('http://res.cloudinary.com/gbl-test/image/upload/x.png'), false);
  assert.equal(isOwnUploadUrl('https://evil.example/gbl-test/x.png'), false);
  assert.equal(isOwnUploadUrl('javascript:alert(1)'), false);
  assert.equal(code(() => run(bag(), { attachments: [{ url: 'https://evil.example/a.pdf' }] })), 'CUSTOMIZATION_INVALID');
  assert.equal(code(() => run(bag(), { print: { method: 'screen-print', logo: { url: 'https://evil.example/a.png' } } })), 'CUSTOMIZATION_INVALID');
  const ok = run(bag(), { attachments: [{ url: FILE, name: 'artwork.png' }], print: { method: 'screen-print', logo: { url: FILE } } });
  assert.equal(ok.spec.attachments.length, 1);
  assert.equal(ok.spec.print.logo.url, FILE);
  assert.equal(code(() => run(bag(), { attachments: Array.from({ length: 6 }, () => ({ url: FILE })) })), 'CUSTOMIZATION_INVALID');
});

test('free text is trimmed, cleaned and limited', () => {
  const result = run(bag(), { requirement: `  Gold\u0007 thread ${'x'.repeat(3000)}` });
  assert.ok(result.spec.requirement.startsWith('Gold thread'));
  assert.equal(result.spec.requirement.length, 2000);
  assert.equal(run(bag(), { requirement: '   ' }), null);
});
