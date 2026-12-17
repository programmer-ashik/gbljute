import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ProductRepository } from '../dist/repositories/product.repository.js';

test('product lookups populate category translations for localized breadcrumbs', async () => {
  const populations = [];
  const query = {
    populate(path, fields) {
      populations.push([path, fields]);
      return query;
    },
    lean() {
      return Promise.resolve({
        _id: 'product-1',
        category: {
          _id: 'category-1',
          name: 'Bags',
          translations: { es: { name: 'Bolsas' } },
        },
        subcategory: {
          _id: 'subcategory-1',
          name: 'Tote Bags',
          translations: { es: { name: 'Bolsas de mano' } },
        },
      });
    },
  };
  const repository = new ProductRepository({
    findById() {
      return query;
    },
  });

  const product = await repository.findById('product-1');

  assert.equal(product.category.translations.es.name, 'Bolsas');
  assert.equal(product.subcategory.translations.es.name, 'Bolsas de mano');
  assert.deepEqual(populations, [
    ['category', 'name slug parentCategory translations'],
    ['subcategory', 'name slug translations'],
  ]);
});
