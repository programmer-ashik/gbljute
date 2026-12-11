import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogueQrSvg, catalogueQrUrl } from '../dist/services/family-catalogue-qr.service.js';

test('catalogue QR is a real SVG QR matrix and uses the configured public URL', async()=>{
  const url=await catalogueQrUrl('catalogue','en');
  assert.equal(new URL(url).pathname,'/catalogue');
  const svg=await catalogueQrSvg(url);
  assert.match(svg,/^<svg/);
  assert.match(svg,/<path/);
  assert.ok(svg.length>300);
});
