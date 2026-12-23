import test from 'node:test';
import assert from 'node:assert/strict';
import { createBannerSchema } from '../dist/validations/cms.validation.js';
import { HeroBanner } from '../dist/models/cms.model.js';

test('hero settings accept responsive layout and appearance without a migration', () => {
  const body = {
    image: 'https://example.com/banner.jpg',
    leftImage: 'https://example.com/left.jpg',
    leftBottomImage: 'https://example.com/bottom.jpg',
    leftTopHref: '/products',
    leftBottomHref: '/catalogue',
    layout: { desktopHeight: 760, tabletHeight: 540, mobileCardHeight: 280, autoplayMs: 6000 },
    appearance: { titleSize: 72, titleColor: '#ffffff', buttonX: 12, showCopy: false },
  };
  assert.equal(createBannerSchema.parse({ body }).body.layout.desktopHeight, 760);
  const banner = new HeroBanner(body);
  assert.equal(banner.layout?.desktopHeight, 760);
  assert.equal(banner.layout?.leftColumnWidth, 34);
  assert.equal(banner.appearance?.showCopy, false);
  assert.equal(banner.appearance?.subtitleSize, 20);
});

test('hero settings reject unsafe links and out-of-range sizing', () => {
  assert.equal(createBannerSchema.safeParse({ body: { image: 'https://example.com/banner.jpg', leftTopHref: 'javascript:alert(1)' } }).success, false);
  assert.equal(createBannerSchema.safeParse({ body: { image: 'https://example.com/banner.jpg', layout: { mobileCardHeight: 10 } } }).success, false);
});
