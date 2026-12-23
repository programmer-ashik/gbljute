import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Category } from '../dist/models/category.model.js';
import { runCategoryTranslationJob } from '../dist/services/category-translation.service.js';

test('category translation job preserves complete locale values and clears the pending flag', async () => {
  const originalFindOneAndUpdate = Category.findOneAndUpdate;
  const originalUpdateOne = Category.updateOne;
  const translations = {
    en: { name: 'Jute Bags', description: 'Natural jute bags' },
    es: { name: 'Bolsas de yute', description: 'Bolsas naturales de yute' },
    nl: { name: 'Jute tassen', description: 'Natuurlijke jutetassen' },
    de: { name: 'Jutesäcke', description: 'Natürliche Jutesäcke' },
    ar: { name: 'حقائب الجوت', description: 'حقائب جوت طبيعية' },
  };
  let update;

  Category.findOneAndUpdate = () => ({
    lean: async () => ({
      _id: 'category-1',
      updatedAt: new Date('2026-12-13T00:00:00Z'),
      name: 'Jute Bags',
      description: 'Natural jute bags',
      translations,
    }),
  });
  Category.updateOne = async (_identity, patch) => {
    update = patch;
    return { matchedCount: 1 };
  };

  try {
    assert.equal(await runCategoryTranslationJob(), true);
    assert.deepEqual(update.$set.translations, translations);
    assert.equal(update.$set.translationPending, false);
  } finally {
    Category.findOneAndUpdate = originalFindOneAndUpdate;
    Category.updateOne = originalUpdateOne;
  }
});
