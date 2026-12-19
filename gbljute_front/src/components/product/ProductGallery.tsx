"use client";

import { useEffect, useRef, useState } from "react";
import { CatalogImage } from "@/components/product/CatalogImage";
import { productImageAlt, productImageSrc } from "@/utils/product";
import { safeImageSrc, useImageFallback } from "@/utils/image";
import type { Language, ProductImage } from "@/types";

type GalleryImage = string | ProductImage;

export function ProductGallery({
  images,
  language,
  productName,
  imageAlt,
  activeIndex,
  onChange,
  customizableLabel,
  prevLabel,
  nextLabel,
  closeLabel,
  zoomHint,
}: {
  images?: GalleryImage[];
  language: Language;
  productName: string;
  imageAlt?: string;
  activeIndex: number;
  onChange: (index: number) => void;
  customizableLabel: string;
  prevLabel: string;
  nextLabel: string;
  closeLabel: string;
  zoomHint: string;
}) {
  const startX = useRef(0);
  const didSwipe = useRef(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const slides = images && images.length > 0 ? images : [""];
  const index = Math.min(activeIndex, slides.length - 1);
  const current = slides[index];
  const src = productImageSrc(current);
  const fallbackAlt = imageAlt || productName;
  const alt = productImageAlt(current, language, fallbackAlt);
  const canPage = slides.length > 1;

  const openLightbox = () => {
    if (src) setLightboxOpen(true);
  };

  const go = (next: number) => {
    if (!canPage) return;
    onChange((next + slides.length) % slides.length);
  };

  useEffect(() => {
    setLightboxOpen(false);
  }, [slides.length, productName]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxOpen(false);
      if (event.key === "ArrowLeft") go(index - 1);
      if (event.key === "ArrowRight") go(index + 1);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [lightboxOpen, index, canPage]);

  return (
    <div className='flex flex-col lg:h-full lg:min-h-0 lg:flex-row lg:gap-3'>
      <div
        className={`relative aspect-[4/5] overflow-hidden sm:aspect-[5/6] lg:aspect-auto lg:min-h-0 lg:min-w-0 lg:flex-1 ${
          src ? "cursor-zoom-in" : ""
        }`}
        title={zoomHint}
        onClick={() => {
          if (didSwipe.current) {
            didSwipe.current = false;
            return;
          }
          openLightbox();
        }}
        onTouchStart={(event) => {
          startX.current = event.touches[0]?.clientX ?? 0;
          didSwipe.current = false;
        }}
        onTouchEnd={(event) => {
          const dx = (event.changedTouches[0]?.clientX ?? 0) - startX.current;
          if (Math.abs(dx) > 48) {
            didSwipe.current = true;
            if (dx > 48) go(index - 1);
            if (dx < -48) go(index + 1);
          }
        }}
      >
        {src ? (
          <CatalogImage
            src={src}
            alt={alt}
            fill
            priority={true}
            sizes='(min-width: 1024px) 50vw, 100vw'
            className='object-contain'
          />
        ) : (
          <PlaceholderTote label={productName} />
        )}

        {customizableLabel ? (
          <span className='absolute left-4 top-4 z-10 rounded-full bg-canvas/92 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink shadow-[0_6px_20px_rgba(26,26,26,0.08)] backdrop-blur-sm'>
            {customizableLabel}
          </span>
        ) : null}

        {src ? (
          <button
            type='button'
            aria-label={zoomHint}
            onClick={(event) => {
              event.stopPropagation();
              openLightbox();
            }}
            className='absolute bottom-3 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-canvas/80 text-ink shadow-sm backdrop-blur-sm transition hover:bg-canvas'
          >
            <ZoomIcon />
          </button>
        ) : null}

        {canPage ? (
          <>
            <button
              type='button'
              aria-label={prevLabel}
              onClick={(event) => {
                event.stopPropagation();
                go(index - 1);
              }}
              className='absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-canvas/55 text-ink backdrop-blur-sm transition hover:bg-canvas/90'
            >
              <Chevron direction='left' />
            </button>
            <button
              type='button'
              aria-label={nextLabel}
              onClick={(event) => {
                event.stopPropagation();
                go(index + 1);
              }}
              className='absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-canvas/55 text-ink backdrop-blur-sm transition hover:bg-canvas/90'
            >
              <Chevron direction='right' />
            </button>
          </>
        ) : null}
      </div>

      {canPage ? (
        <div className='no-scrollbar mt-3 flex shrink-0 gap-2 overflow-x-auto p-1 lg:order-first lg:mt-0 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden'>
          {slides.map((image, slideIndex) => {
            const thumb = productImageSrc(image);
            const active = slideIndex === index;
            return (
              <button
                key={thumb ?? slideIndex}
                type='button'
                onClick={() => onChange(slideIndex)}
                onDoubleClick={() => {
                  onChange(slideIndex);
                  if (thumb) setLightboxOpen(true);
                }}
                aria-label={`${productName} ${slideIndex + 1}`}
                className={`h-20 w-20 shrink-0 overflow-hidden transition ${
                  active
                    ? "ring-2 ring-ink ring-offset-2 ring-offset-canvas"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                {thumb ? (
                  <CatalogImage
                    src={thumb}
                    alt={productImageAlt(image, language, fallbackAlt)}
                    width={80}
                    height={80}
                    className='h-full w-full object-cover'
                  />
                ) : (
                  <PlaceholderTote compact label='' />
                )}
              </button>
            );
          })}
        </div>
      ) : null}

      {lightboxOpen && src ? (
        <div
          role='dialog'
          aria-modal='true'
          aria-label={productName}
          className='fixed inset-0 z-[80] flex items-center justify-center bg-ink/88 p-4 sm:p-8'
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type='button'
            aria-label={closeLabel}
            onClick={() => setLightboxOpen(false)}
            className='absolute right-4 top-4 z-10 rounded-full bg-canvas/90 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink'
          >
            {closeLabel}
          </button>
          {canPage ? (
            <>
              <button
                type='button'
                aria-label={prevLabel}
                onClick={(event) => {
                  event.stopPropagation();
                  go(index - 1);
                }}
                className='absolute left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-canvas/85 text-ink'
              >
                <Chevron direction='left' />
              </button>
              <button
                type='button'
                aria-label={nextLabel}
                onClick={(event) => {
                  event.stopPropagation();
                  go(index + 1);
                }}
                className='absolute right-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-canvas/85 text-ink'
              >
                <Chevron direction='right' />
              </button>
            </>
          ) : null}
          <img
            src={safeImageSrc(src)}
            onError={useImageFallback}
            alt={alt}
            className='max-h-full max-w-full object-contain'
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={() => setLightboxOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}

function ZoomIcon() {
  return (
    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden>
      <circle
        cx='11'
        cy='11'
        r='6.25'
        stroke='currentColor'
        strokeWidth='1.8'
      />
      <path
        d='M16.2 16.2 20 20'
        stroke='currentColor'
        strokeWidth='1.8'
        strokeLinecap='round'
      />
      <path
        d='M11 8.5v5M8.5 11h5'
        stroke='currentColor'
        strokeWidth='1.8'
        strokeLinecap='round'
      />
    </svg>
  );
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden>
      <path
        d={direction === "left" ? "M14.5 6 8.5 12l6 6" : "M9.5 6l6 6-6 6"}
        stroke='currentColor'
        strokeWidth='1.8'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

function PlaceholderTote({
  label,
  compact,
}: {
  label: string;
  compact?: boolean;
}) {
  return (
    <div className='flex h-full w-full flex-col items-center justify-center bg-[linear-gradient(160deg,#e8dfd0_0%,#f3eadc_55%,#d9cbb6_100%)] text-ink-muted'>
      <svg
        width={compact ? 36 : 88}
        height={compact ? 36 : 88}
        viewBox='0 0 88 88'
        fill='none'
        aria-hidden
      >
        <path
          d='M22 34h44l-4 42H26L22 34Z'
          stroke='#6d7c61'
          strokeWidth='2.2'
          strokeLinejoin='round'
        />
        <path
          d='M32 34v-6a12 12 0 0 1 24 0v6'
          stroke='#6d7c61'
          strokeWidth='2.2'
          strokeLinecap='round'
        />
      </svg>
      {label && !compact ? (
        <p className='mt-3 max-w-[16rem] px-4 text-center text-xs tracking-[0.08em]'>
          {label}
        </p>
      ) : null}
    </div>
  );
}
