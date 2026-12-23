import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base32Decode,
  base32Encode,
  generateRecoveryCodes,
  hashRecoveryCode,
  openSecret,
  sealSecret,
  totpAt,
  verifyTotp,
} from '../dist/utils/totp.js';

// RFC 6238 appendix B, SHA-1 seed "12345678901234567890" (last 6 of the 8-digit values).
const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890'));
const vectors = [
  [59, '287082'],
  [1111111109, '081804'],
  [1111111111, '050471'],
  [1234567890, '005924'],
  [2000000000, '279037'],
];

test('TOTP matches the RFC 6238 test vectors', () => {
  for (const [seconds, code] of vectors) assert.equal(totpAt(RFC_SECRET, Math.floor(seconds / 30)), code);
});

test('verifyTotp allows one step of clock drift and refuses reuse', () => {
  const now = 1111111111 * 1000;
  const step = Math.floor(1111111111 / 30);
  assert.equal(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, step), -1, now), step);
  assert.equal(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, step - 1), -1, now), step - 1);
  assert.equal(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, step - 2), -1, now), null);
  assert.equal(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, step), step, now), null, 'already used');
  assert.equal(verifyTotp(RFC_SECRET, 'abcdef', -1, now), null);
});

test('base32 round-trips and secrets are sealed with authentication', () => {
  const bytes = Buffer.from('two-factor secret bytes');
  assert.deepEqual(base32Decode(base32Encode(bytes)), bytes);
  const sealed = sealSecret('JBSWY3DPEHPK3PXP');
  assert.notEqual(sealed, 'JBSWY3DPEHPK3PXP');
  assert.equal(openSecret(sealed), 'JBSWY3DPEHPK3PXP');
  const parts = sealed.split('.');
  parts[3] = Buffer.from('tampered').toString('base64');
  assert.throws(() => openSecret(parts.join('.')));
});

test('recovery codes are unique and hash the same with or without the dash', () => {
  const codes = generateRecoveryCodes();
  assert.equal(new Set(codes).size, 10);
  assert.match(codes[0], /^[a-z2-7]{4}-[a-z2-7]{4}$/);
  assert.equal(hashRecoveryCode(codes[0]), hashRecoveryCode(codes[0].replace('-', '').toUpperCase()));
});
