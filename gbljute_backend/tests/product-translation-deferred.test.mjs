import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fillLocaleMap,
  isSameWordTranslation,
  withDeferredProductTranslations,
} from '../dist/services/translation.service.js';

test('product writes keep source and manual locales without copying English into pending locales', async () => {
  const result = await withDeferredProductTranslations(() => fillLocaleMap(
    { en: 'Jute tote', es: 'Bolso de yute' },
    undefined,
    'en',
    { en: 'Jute tote', nl: 'Jute tas', de: 'Jute tote', ar: '' },
  ));
  assert.equal(result.en, 'Jute tote');
  assert.equal(result.es, 'Bolso de yute');
  assert.equal(result.nl, 'Jute tas');
  assert.equal(result.de, '');
  assert.equal(result.ar, '');
});

test('changed source clears stale automatic locales while preserving explicit manual text', async () => {
  const result = await withDeferredProductTranslations(() => fillLocaleMap(
    { en: 'New jute tote', es: 'Nuevo bolso de yute' },
    undefined,
    'en',
    { en: 'Old jute tote', es: 'Bolso viejo', nl: 'Oude jute tas' },
    true,
  ));
  assert.equal(result.en, 'New jute tote');
  assert.equal(result.es, 'Nuevo bolso de yute');
  assert.equal(result.nl, '');
});

test('short names spelled the same in another language count as translated; sentences do not', () => {
  for (const word of ['Natural', 'Bangladesh', 'Front', '100% jute']) {
    assert.equal(isSameWordTranslation(word), true, word);
  }
  assert.equal(isSameWordTranslation(''), false);
  assert.equal(isSameWordTranslation('Handwoven from natural sea grass with sturdy handles'), false);
  assert.equal(isSameWordTranslation('x'.repeat(41)), false);
});
