import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fillLocaleMap,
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
