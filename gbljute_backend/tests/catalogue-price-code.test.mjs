import test from 'node:test';
import assert from 'node:assert/strict';
import { cataloguePriceCode } from '../dist/utils/catalogue-price-code.js';
import { authorize } from '../dist/middlewares/authorize.middleware.js';

test('staff-only price code uses cents without changing public SKU', () => {
  assert.equal(cataloguePriceCode(12.50), 'P-01250');
  assert.equal(cataloguePriceCode(0), 'P-00000');
  assert.throws(() => cataloguePriceCode(-1));
});

test('staff authorization excludes guests, customers and vendors', () => {
  const check = role => new Promise(resolve => authorize('admin', 'super_admin')(
    role ? { user: { role } } : {}, {}, error => resolve(error?.statusCode ?? 200)));
  return Promise.all([check(undefined), check('customer'), check('vendor'), check('admin'), check('super_admin')])
    .then(codes => assert.deepEqual(codes, [401, 403, 403, 200, 200]));
});
