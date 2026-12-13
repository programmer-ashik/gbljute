import type { SyntheticEvent } from 'react';

export const IMAGE_PLACEHOLDER = '/images/placeholder.svg';

const knownBrokenImage = /photo-1590874103328-eac38a941954|1797143903839-f4d3f50bb415_hnbso2|1797143903843-8bb6d3c97d0b_xzj5r0|1797143903846-d4c021e6f79d_xpn0ob/i;

export function safeImageSrc(value: unknown): string {
  if (typeof value !== 'string') return IMAGE_PLACEHOLDER;
  const src = value.trim();
  if (!src || knownBrokenImage.test(src)) return IMAGE_PLACEHOLDER;
  if (src.startsWith('/') && !src.startsWith('//')) return src;
  try {
    const url = new URL(src);
    return url.protocol === 'https:' || url.protocol === 'http:' ? src : IMAGE_PLACEHOLDER;
  } catch {
    return IMAGE_PLACEHOLDER;
  }
}

export function useImageFallback(event: SyntheticEvent<HTMLImageElement>): void {
  const image = event.currentTarget;
  if (!image.src.endsWith(IMAGE_PLACEHOLDER)) image.src = IMAGE_PLACEHOLDER;
}
