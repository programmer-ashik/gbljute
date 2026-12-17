"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useAppSelector } from "@/store";
import { ProductCard } from "@/components/product/ProductCard";
import { CmsLink } from "@/components/cms/CmsLink";
import { HERO_IMAGES } from "@/utils/constants";
import { t, dictTexts } from "@/i18n/dictionary";
import { uniqueBy } from "@/utils/cms";
import { useGetCmsContentQuery } from "@/services/api";
import { LocaleText } from "@/components/i18n/LocaleText";
import { LOCALE_INTL } from "@/i18n/locales";
import { safeImageSrc, useImageFallback } from "@/utils/image";
import type {
  CmsBanner,
  CmsBlog,
  CmsCatalogueRailItem,
  CmsCertificate,
  CmsPartner,
  CmsPublicContent,
  Language,
  Product,
} from "@/types";

export function HomePage({
  sellers,
  cms,
}: {
  sellers: Product[];
  cms?: CmsPublicContent | null;
}) {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data: cmsData } = useGetCmsContentQuery({ lang: language });
  const content = cmsData?.data ?? cms ?? null;
  const banners: CmsBanner[] = uniqueBy(
    Array.isArray(content?.banners) && content.banners.length
      ? content.banners.filter(Boolean)
      : copy.hero.slides.slice(0, 1).map((item, index) => ({
          _id: `fallback-${index}`,
          image: HERO_IMAGES[index] ?? HERO_IMAGES[0] ?? "",
          title: item.title,
          subtitle: item.subtitle,
          kicker: copy.hero.kicker,
          ctaLabel: copy.hero.cta,
          ctaHref: "/products",
          secondaryCtaLabel: copy.hero.wholesale,
          secondaryCtaHref: "/wholesale",
        })),
    (item) => `${item.image}|${item.title}`.toLowerCase() || item._id,
  );

  const certificates: CmsCertificate[] = uniqueBy(
    (Array.isArray(content?.certificates) ? content.certificates : []).filter(
      (item) => item?.title && item?.image,
    ),
    (item) => item._id || `${item.title}|${item.issuer}`.toLowerCase(),
  );

  const partners: CmsPartner[] = uniqueBy(
    (Array.isArray(content?.partners) ? content.partners : []).filter(
      (item) => item?.image,
    ),
    (item) => item._id || `${item.image}|${item.name}`.toLowerCase(),
  );
  const blogs: CmsBlog[] = uniqueBy(
    Array.isArray(content?.blogs) ? content.blogs.filter(Boolean) : [],
    (item) => item.slug || item._id,
  );
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const current = banners[slide] ?? banners[0];

  useEffect(() => {
    setSlide(0);
  }, [banners.length]);

  useEffect(() => {
    if (paused || banners.length < 2) return;
    const timer = window.setInterval(() => {
      setSlide((index) => (index + 1) % banners.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, banners.length]);

  return (
    <>
      <section
        className='relative min-h-screen overflow-hidden bg-ink'
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <AnimatePresence mode='wait'>
          <motion.img
            key={current?._id ?? current?.image}
            src={safeImageSrc(current?.image)}
            onError={useImageFallback}
            alt={current?.title || ""}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className='absolute inset-0 h-full w-full object-cover'
          />
        </AnimatePresence>
        <div className='absolute inset-0 bg-gradient-to-r from-ink/70 via-ink/35 to-transparent' />
        <div className='relative mx-auto flex min-h-[78vh] max-w-7xl flex-col justify-end px-6 py-20'>
          {current?.kicker ? (
            <p className='text-xs uppercase tracking-[0.28em] text-sand'>
              {current.kicker}
            </p>
          ) : null}
          <h1 className='mt-4 max-w-2xl font-display text-4xl font-semibold leading-[1.1] text-canvas sm:text-6xl'>
            {current?.title}
          </h1>
          {current?.subtitle ? (
            <p className='mt-5 max-w-xl text-base leading-relaxed text-sand sm:text-lg'>
              {current.subtitle}
            </p>
          ) : null}
          <div className='mt-8 flex flex-wrap gap-3'>
            {current?.ctaLabel && current.ctaHref ? (
              <CmsLink
                href={current.ctaHref}
                className='rounded-full bg-canvas px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-ink'
              >
                {current.ctaLabel}
              </CmsLink>
            ) : null}
            {current?.secondaryCtaLabel && current.secondaryCtaHref ? (
              <CmsLink
                href={current.secondaryCtaHref}
                className='rounded-full border border-canvas/70 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas'
              >
                {current.secondaryCtaLabel}
              </CmsLink>
            ) : null}
          </div>
          <div className='mt-10 flex gap-2'>
            {banners.map((item, index) => (
              <button
                key={item._id}
                type='button'
                onClick={() => setSlide(index)}
                aria-label={item.title}
                aria-pressed={index === slide}
                className={`h-1.5 w-10 rounded-full ${index === slide ? "bg-canvas" : "bg-canvas/30"}`}
              />
            ))}
          </div>
        </div>
      </section>
      <div className='py-12'>
        <ProductRail
          title={copy.home.bestSellers}
          href='/products'
          language={language}
          products={sellers}
        />
      </div>
      {certificates.length > 0 && (
        <section className='mx-auto max-w-7xl px-6 py-8'>
          <h2 className='font-display text-3xl font-semibold'>
            {copy.certs.title}
          </h2>
          <div className='mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3'>
            {certificates.map((item) => (
              <article
                key={item._id}
                className='flex min-w-0 flex-col rounded-xl border border-line bg-white p-5'
              >
                <a
                  href={safeImageSrc(item.image)}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='mb-5 flex h-40 items-center justify-center overflow-hidden rounded-lg bg-canvas'
                  aria-label={item.title}
                >
                  <img
                    src={safeImageSrc(item.image)}
                    onError={useImageFallback}
                    alt={item.title}
                    className='h-full w-full object-contain'
                  />
                </a>
                <h3 className='font-display text-lg font-semibold'>
                  {item.title}
                </h3>
                {item.issuer ? (
                  <p className='mt-1 text-xs uppercase tracking-[0.16em] text-sage-dark'>
                    {item.issuer}
                  </p>
                ) : null}
                {item.description ? (
                  <p className='mt-2 text-sm leading-relaxed text-ink-muted'>
                    {item.description}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      )}

      {partners.length > 0 ? (
        <section className='mx-auto max-w-7xl px-6 pb-20'>
          <p className='text-xs uppercase tracking-[0.22em] text-sage-dark'>
            {copy.home.partnersTitle}
          </p>
          <div className='mt-8 grid grid-cols-2 items-center gap-6 sm:grid-cols-3 lg:grid-cols-4'>
            {partners.map((partner) => {
              const logo = (
                <div className='flex h-28 w-full items-center justify-center px-4 sm:h-32'>
                  <img
                    src={safeImageSrc(partner.image)}
                    onError={useImageFallback}
                    alt={partner.name}
                    className='max-h-full w-full max-w-[420px] object-contain sm:max-w-[360px]'
                  />
                </div>
              );
              return partner.href ? (
                <CmsLink
                  key={partner._id}
                  href={partner.href}
                  className='flex items-center justify-center'
                >
                  {logo}
                </CmsLink>
              ) : (
                <div
                  key={partner._id}
                  className='flex items-center justify-center'
                >
                  {logo}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <CatalogueRail
        title={copy.catalog.title}
        href='/catalogue'
        language={language}
        items={content?.catalogueRail ?? []}
      />
      {/* blogs */}
      {blogs.length > 0 ? (
        <section className='mx-auto max-w-7xl px-6 pb-20'>
          <div className='mb-8 flex items-end justify-between'>
            <h2 className='font-display text-3xl font-semibold'>
              {copy.home.blogTitle}
            </h2>
            <ViewAllLink href='/blog'>
              <LocaleText
                language={language}
                texts={dictTexts((d) => d.home.blogViewAll)}
              />
            </ViewAllLink>
          </div>
          <div className='grid gap-8 md:grid-cols-3'>
            {blogs.slice(0, 3).map((post) => (
              <article key={post._id} className='border border-line'>
                {post.image ? (
                  <Link
                    href={`/blog/${post.slug}`}
                    className='block overflow-hidden'
                  >
                    <img
                      src={safeImageSrc(post.image)}
                      onError={useImageFallback}
                      alt={post.title}
                      className='h-48 w-full object-cover'
                    />
                  </Link>
                ) : null}
                <div className='px-5 py-5'>
                  {post.publishedAt ? (
                    <p className='text-[11px] uppercase tracking-[0.16em] text-ink-muted'>
                      {new Date(post.publishedAt).toLocaleDateString(
                        LOCALE_INTL[language],
                        { day: "numeric", month: "long", year: "numeric" },
                      )}
                    </p>
                  ) : null}
                  <h3 className='mt-2 font-display text-xl font-semibold'>
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h3>
                  {post.excerpt ? (
                    <p className='mt-2 line-clamp-3 text-sm leading-relaxed text-ink-muted'>
                      {post.excerpt}
                    </p>
                  ) : null}
                  <Link
                    href={`/blog/${post.slug}`}
                    className='mt-4 inline-block text-xs uppercase tracking-[0.18em] text-sage-dark'
                  >
                    {copy.home.readMore}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className='mx-auto max-w-7xl px-6 pb-24'>
        <div className='flex flex-col justify-between gap-8 border border-line bg-sand/40 px-8 py-12 md:flex-row md:items-center'>
          <div className='max-w-xl'>
            <p className='text-xs uppercase tracking-[0.22em] text-sage-dark'>
              {copy.home.b2bKicker}
            </p>
            <h2 className='mt-3 font-display text-3xl font-semibold'>
              {copy.home.b2bTitle}
            </h2>
            <p className='mt-4 text-sm leading-relaxed text-ink-muted'>
              {copy.home.b2bBody}
            </p>
          </div>
          <Link
            href='/wholesale'
            className='rounded-full bg-ink px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas'
          >
            {copy.home.b2bCta}
          </Link>
        </div>
      </section>
    </>
  );
}

function ViewAllLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      className='relative inline-flex'
      initial='rest'
      whileHover='hover'
      animate='rest'
    >
      <Link
        href={href}
        className='relative inline-flex pb-1 text-xs uppercase tracking-[0.18em] text-ink-muted transition-colors duration-300 hover:text-ink'
      >
        {children}
        <span className='pointer-events-none absolute inset-x-0 -bottom-0.5 h-px overflow-hidden'>
          <motion.span
            className='block h-full w-full bg-current'
            variants={{
              rest: { x: "-100%" },
              hover: { x: "0%" },
            }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          />
        </span>
      </Link>
    </motion.div>
  );
}

function ProductRail({
  title,
  href,
  language,
  products,
}: {
  title: string;
  href: string;
  language: Language;
  products: Product[];
}) {
  return (
    <section className='mx-auto max-w-7xl px-6 pb-16'>
      <div className='mb-8 flex items-end justify-between'>
        <h2 className='font-display text-3xl font-semibold'>{title}</h2>
        <ViewAllLink href={href}>
          <LocaleText
            language={language}
            texts={dictTexts((d) => d.home.viewAll)}
          />
        </ViewAllLink>
      </div>
      <div className='no-scrollbar flex gap-6 overflow-x-auto pb-4'>
        {products.map((product) => (
          <div
            key={product._id}
            className='min-w-[240px] max-w-[260px] flex-1 h-full'
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  );
}

function CatalogueRail({
  title,
  href,
  language,
  items,
}: {
  title: string;
  href: string;
  language: Language;
  items: CmsCatalogueRailItem[];
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (paused || reduceMotion || items.length < 2) return;
    const timer = window.setInterval(
      () => setActive((index) => (index + 1) % items.length),
      5500,
    );
    return () => window.clearInterval(timer);
  }, [items.length, paused, reduceMotion]);
  const current = items[active] ?? items[0];
  if (!current) return null;
  return (
    <section className='w-full pb-16'>
      <div className='mx-auto mb-7 flex max-w-7xl items-end justify-between gap-4 px-6'>
        <h2 className='font-display text-3xl font-semibold'>{title}</h2>
        <ViewAllLink href={href}>{t(language).home.viewAll}</ViewAllLink>
      </div>
      <div
        className='relative h-[260px] w-full overflow-hidden bg-sand'
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setPaused(false);
        }}
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={current._id}
            className='absolute inset-0'
            initial={reduceMotion ? { opacity: 0 } : { x: "100%" }}
            animate={reduceMotion ? { opacity: 1 } : { x: "0%" }}
            exit={reduceMotion ? { opacity: 0 } : { x: "-100%" }}
            transition={{
              duration: reduceMotion ? 0.2 : 0.7,
              ease: "easeInOut",
            }}
          >
            <CmsLink href={current.href} className='group block h-full w-full'>
              <img
                src={safeImageSrc(current.image)}
                onError={useImageFallback}
                alt={current.title}
                className='h-full w-full object-fit transition-transform duration-700 group-hover:scale-[1.02]'
              />
              <div className='pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent' />
              <div className='absolute bottom-7 left-6 max-w-3xl text-canvas sm:left-12'>
                <h3 className='font-display text-2xl font-semibold sm:text-3xl'>
                  {current.title}
                </h3>
                {current.subtitle && (
                  <p className='mt-1 text-sm sm:text-base'>
                    {current.subtitle}
                  </p>
                )}
              </div>
            </CmsLink>
          </motion.div>
        </AnimatePresence>
        {items.length > 1 && (
          <div className='absolute bottom-7 right-6 z-10 flex gap-2 sm:right-12'>
            {items.map((item, index) => (
              <button
                key={item._id}
                type='button'
                onClick={() => setActive(index)}
                aria-label={`${title}: ${item.title}`}
                aria-pressed={index === active}
                className={`h-2.5 w-2.5 rounded-full border border-white ${index === active ? "bg-white" : "bg-white/30"}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
