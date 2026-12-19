"use client";

import { useState } from 'react';
import Image from 'next/image';
import { IMAGE_PLACEHOLDER, safeImageSrc } from '@/utils/image';

const OPTIMIZED_HOSTS = new Set(['images.unsplash.com', 'res.cloudinary.com']);

function imageHost(src: string): 'local' | string {
  if (src.startsWith('/') && !src.startsWith('//')) return 'local';
  try {
    return new URL(src).hostname;
  } catch {
    return '';
  }
}

export function CatalogImage({
  src,
  alt,
  priority = false,
  fill = false,
  className,
  sizes,
  width,
  height,
}: {
  src: string;
  alt: string;
  priority?: boolean;
  fill?: boolean;
  className?: string;
  sizes?: string;
  width?: number;
  height?: number;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imageSrc = safeImageSrc(src);
  const resolvedSrc = failedSrc === imageSrc ? IMAGE_PLACEHOLDER : imageSrc;
  const host = imageHost(resolvedSrc);
  const isDatabaseTemplateImage =
    /^\/api\/v1\/catalogue\/template-images\/[a-f0-9]{24}$/i.test(resolvedSrc);
  const unoptimized =
    isDatabaseTemplateImage || (host !== 'local' && !OPTIMIZED_HOSTS.has(host));

  if (fill) {
    return (
      <Image
        src={resolvedSrc}
        onError={() => setFailedSrc(imageSrc)}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes}
        className={className}
        unoptimized={unoptimized}
      />
    );
  }

  return (
    <Image
      src={resolvedSrc}
      onError={() => setFailedSrc(imageSrc)}
      alt={alt}
      width={width ?? 80}
      height={height ?? 80}
      priority={priority}
      className={className}
      unoptimized={unoptimized}
    />
  );
}
