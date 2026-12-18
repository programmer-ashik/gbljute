import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_PERMISSIONS, PRESET_ROLES, normalizePermissions } from '../dist/constants/permissions.js';
import { getPermissions, isSubset } from '../dist/utils/permissions.js';
import { StaffRole } from '../dist/models/staff-role.model.js';
import { requirePermission } from '../dist/middlewares/permission.middleware.js';

test('edit implies view, unknown permissions are dropped', () => {
  assert.deepEqual(normalizePermissions(['orders:edit', 'nope:edit', 'dashboard:edit']), ['orders:view', 'orders:edit']);
});

test('preset roles hold only known permissions and never staff rights', () => {
  for (const role of PRESET_ROLES) {
    assert.ok(role.permissions.length > 0, role.name);
    assert.ok(role.permissions.every((p) => ALL_PERMISSIONS.includes(p)), role.name);
    assert.ok(!role.permissions.some((p) => p.startsWith('staff:')), role.name);
  }
});

test('who gets which permissions', async () => {
  const original = StaffRole.findById;
  StaffRole.findById = (id) => ({
    select: () => ({ lean: async () => (id === 'sales' ? { permissions: ['orders:edit', 'quotations:edit'] } : null) }),
  });
  try {
    assert.equal((await getPermissions({ role: 'super_admin' })).length, ALL_PERMISSIONS.length);
    assert.equal((await getPermissions({ role: 'admin' })).length, ALL_PERMISSIONS.length, 'legacy admin keeps full access');
    assert.deepEqual(await getPermissions({ role: 'vendor' }), [], 'vendor without role: nothing');
    assert.deepEqual(await getPermissions({ role: 'customer', staffRoleId: 'sales' }), [], 'customers never');
    assert.deepEqual(await getPermissions({ role: 'admin', staffRoleId: 'sales' }), ['orders:view', 'orders:edit', 'quotations:view', 'quotations:edit']);
    assert.deepEqual(await getPermissions({ role: 'admin', staffRoleId: 'deleted-role' }), [], 'deleted role fails closed');

    const run = (user, ...perms) =>
      new Promise((resolve) => requirePermission(...perms)({ user }, {}, (error) => resolve(error?.statusCode ?? error?.status ?? (error ? 'error' : 'ok'))));
    assert.equal(await run({ id: '1', role: 'admin', staffRoleId: 'sales' }, 'orders:edit'), 'ok');
    assert.equal(await run({ id: '1', role: 'admin', staffRoleId: 'sales' }, 'products:edit'), 403);
    assert.equal(await run({ id: '1', role: 'admin', staffRoleId: 'sales' }, 'products:edit', 'quotations:view'), 'ok', 'any of');
    assert.equal(await run(undefined, 'orders:view'), 401);
  } finally {
    StaffRole.findById = original;
  }
});

test('no granting beyond your own rights', () => {
  assert.ok(isSubset(['orders:view'], ['orders:view', 'orders:edit']));
  assert.ok(!isSubset(['staff:edit'], ['orders:view']));
});

test('only access tokens open a session (not unsubscribe, invite or 2FA tokens)', async () => {
  const jwt = (await import('jsonwebtoken')).default;
  const { env } = await import('../dist/config/env.js');
  const { verifyToken, generateToken } = await import('../dist/utils/jwt.js');
  assert.equal(verifyToken(generateToken('u1', 'admin', 0)).sub, 'u1');
  for (const payload of [
    { sub: 'u1', purpose: 'email-unsubscribe' },
    { sub: 'u1', type: 'staff-invite', tokenVersion: 0 },
    { sub: 'u1', type: '2fa', tokenVersion: 0 },
  ]) {
    assert.throws(() => verifyToken(jwt.sign(payload, env.JWT_SECRET)), JSON.stringify(payload));
  }
});
