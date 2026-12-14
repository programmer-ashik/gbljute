import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProductCsv } from '../dist/utils/product-csv.js';
import { categoryPath, familyOf, fieldsOf, validateAttributeValues } from '../dist/constants/product-families.js';
import { reservedSkuKeys } from '../dist/utils/sku-identity.js';
import { generateItemCode } from '../dist/utils/item-code.js';
import { Product } from '../dist/models/product.model.js';
import { ProductRepository } from '../dist/repositories/product.repository.js';

const node = (id, slug, parentCategory, isActive = true) => [id, { _id: id, slug, parentCategory, isActive }];
test('nested tote, bags and rugs resolve without reclassifying mixed decor', () => {
  const nodes = new Map([node('b','jute-bags'),node('t','tote-bags','b'),node('s','printed','t'),
    node('d','home-lifestyle-decor'),node('r','jute-area-rugs','d')]);
  assert.equal(familyOf(categoryPath('s', nodes)), 'tote-bags');
  assert.equal(familyOf(categoryPath('b', nodes)), 'bags');
  assert.equal(familyOf(categoryPath('r', nodes)), 'rugs');
  assert.equal(familyOf(categoryPath('d', nodes)), undefined);
});
test('hidden ancestor, broken parent and cycle all exclude placement', () => {
  for (const parent of [node('b','bags',undefined,false),node('b','bags','missing'),node('b','bags','s')]) {
    assert.deepEqual(categoryPath('s', new Map([parent,node('s','child','b')])), []);
  }
});
test('inherited field choices and units are validated', () => {
  const fields = fieldsOf([{_id:'r',slug:'rugs',isActive:true}]);
  assert.equal(validateAttributeValues(fields,{ shape:'Round', pileHeightMm:0 }), undefined);
  assert.equal(validateAttributeValues(fields,{ shape:'Other' }), 'Shape');
  assert.equal(validateAttributeValues(fields,{ pileHeightMm:-1 }), 'Pile height (mm)');
});
test('retired identities remain reserved and case-folded duplicates fail', () => {
  assert.deepEqual(reservedSkuKeys(['OLD'],['new']), ['OLD','NEW']);
  assert.throws(() => reservedSkuKeys([],['Bag','bag']));
});
test('CSV supports quoted commas, doubled quotes, CRLF, and reports malformed input', () => {
  const header = 'name,sku,basePrice,image,category';
  const [row] = parseProductCsv(header + '\r\n"Bag, ""Large""",sku,2,https://example.test/image,bags');
  assert.equal(row.values.name, 'Bag, "Large"');
  assert.equal(row.row, 2);
  assert.throws(() => parseProductCsv(header + '\n"open'));
  assert.equal(parseProductCsv(header + '\nshort,row')[0].valid, false);
});

test('short item codes skip existing database codes and validate components', async () => {
  const originalExists = Product.exists;
  const checked = [];
  Product.exists = async (filter) => {
    checked.push(filter.itemCode);
    return checked.length === 1 ? { _id: 'existing' } : null;
  };
  try {
    assert.equal(await generateItemCode({ categoryCode: 'BG', itemCode: 'BL', lastSeq: 0, variantCode: 'NA' }), 'BGBL-002-NA');
    assert.equal(String(checked[0]), '/^BGBL-001-NA$/i');
    await assert.rejects(generateItemCode({ categoryCode: 'B1', itemCode: 'BL', lastSeq: 0 }));
    await assert.rejects(generateItemCode({ categoryCode: 'BG', itemCode: 'BL', lastSeq: 999 }));
  } finally {
    Product.exists = originalExists;
  }
});

test('variant identifiers stay distinct for repeated colors and follow the final product code', async () => {
  const { assignVariantIdentifiers } = await import('../dist/utils/variant-identifiers.js');
  const variants = [
    { color: 'Natural', size: 'ONE', sku: 'OLD-1' },
    { color: 'Natural', size: 'ONE', sku: 'OLD-2' },
  ];
  const result = assignVariantIdentifiers(variants, 'JULA-002');
  assert.equal(result[0].itemCode, 'JULA-002-NA');
  assert.notEqual(result[1].itemCode, result[0].itemCode);
  assert.notEqual(result[1].slug, result[0].slug);
});

test('product list sorts by creation time before projection and retains the timestamp', async () => {
  let pipeline;
  const repository = new ProductRepository({
    aggregate: async (stages) => {
      pipeline = stages;
      return [{ data: [], total: [{ count: 0 }] }];
    },
  });

  await repository.getProductsWithAggregation({}, {
    skip: 0,
    limit: 8,
    sort: { createdAt: -1, _id: -1 },
  });

  const projectIndex = pipeline.findIndex((stage) => stage.$project);
  const sortIndex = pipeline.findIndex((stage) => stage.$sort);
  assert.equal(pipeline[projectIndex].$project.createdAt, 1);
  assert.deepEqual(pipeline[sortIndex].$sort, { createdAt: -1, _id: -1 });
  assert.ok(sortIndex < projectIndex);
});
