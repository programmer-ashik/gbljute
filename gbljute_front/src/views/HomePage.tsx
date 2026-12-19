"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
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
import { homeCopy, type FamilySlug, type ServiceKey } from "@/i18n/home";
import { ColourPreview, type PreviewColour } from "@/components/home/ColourPreview";
import { CbmEstimator } from "@/components/home/CbmEstimator";
import type { HomeFamily } from "@/lib/homeFamilies";
import type {
  CmsBanner,
  CmsBlog,
  CmsCertificate,
  CmsPartner,
  CmsPublicContent,
  Language,
  Product,
} from "@/types";

export function HomePage({
  sellers,
  cms,
  families = [],
}: {
  sellers: Product[];
  cms?: CmsPublicContent | null;
  families?: HomeFamily[];
}) {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const home = homeCopy(language);
  // Real colour options from customizable products, when the catalogue has them.
  const previewColours: PreviewColour[] = uniqueBy(
    sellers
      .filter((product) => product.isCustomizable)
      .flatMap((product) => product.customization?.colours ?? [])
      .filter((colour) => colour.hex)
      .map((colour) => ({
        key: colour.key,
        hex: colour.hex!,
        name: colour.label?.[language] || colour.label?.en || colour.key,
      })),
    (colour) => colour.hex!.toLowerCase(),
  );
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
          <motion.div
            key={current?._id ?? current?.image}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className='absolute inset-0'
          >
            <picture>
              {/* Portrait screens (phones, upright tablets) use the banner's portrait image.
                  Stored as `leftImage` for compatibility; labelled "Mobile / portrait image" in admin. */}
              {current?.leftImage ? (
                <source
                  media='(max-aspect-ratio: 1/1)'
                  srcSet={safeImageSrc(current.leftImage)}
                />
              ) : null}
              <img
                src={safeImageSrc(current?.image)}
                onError={useImageFallback}
                alt={current?.title || ""}
                className='h-full w-full object-cover'
              />
            </picture>
          </motion.div>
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
          <div className='mt-6 flex gap-2'>
            {banners.map((item, index) => (
              <button
                key={item._id}
                type='button'
                onClick={() => setSlide(index)}
                aria-label={item.title}
                aria-pressed={index === slide}
                className='flex h-11 w-10 items-center'
              >
                <span
                  className={`h-1.5 w-full rounded-full ${index === slide ? "bg-canvas" : "bg-canvas/30"}`}
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      <ServicesSection home={home} />
      <FamiliesSection home={home} families={families} />
      <ProcessSection home={home} />
      <CustomizeSection home={home} language={language} colours={previewColours} />

      <div className='pt-4'>
        <ProductRail
          title={copy.home.bestSellers}
          href='/products'
          language={language}
          products={sellers}
        />
      </div>
      <ToolsSection home={home} language={language} />
      <CatalogueBand home={home} />
      {certificates.length > 0 ? (
        <CredentialsSection
          home={home}
          title={copy.certs.title}
          certificates={certificates}
        />
      ) : null}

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

      {blogs.length > 0 ? (
        <JournalSection
          home={home}
          title={copy.home.blogTitle}
          readMore={copy.home.readMore}
          language={language}
          posts={blogs.slice(0, 4)}
        />
      ) : null}

      <FinalCta home={home} />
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
      <div className='mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3'>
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
type HomeText = ReturnType<typeof homeCopy>;

const SERVICES: { key: ServiceKey; href: string }[] = [
  { key: "catalogue", href: "/catalogue" },
  { key: "book", href: "/catalogue/book" },
  { key: "customize", href: "/products?customizable=true" },
  { key: "quote", href: "/quote" },
  { key: "calculator", href: "/import-calculator" },
  { key: "account", href: "/register" },
];

const primaryButton =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-forest px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas transition-colors hover:bg-forest-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest";
const secondaryButton =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-ink/25 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest";

function SectionHeading({
  kicker,
  title,
  intro,
  dark = false,
}: {
  kicker: string;
  title: string;
  intro?: string;
  dark?: boolean;
}) {
  return (
    <div className='max-w-2xl'>
      <p
        className={`text-xs uppercase tracking-[0.22em] ${dark ? "text-jute" : "text-sage-dark"}`}
      >
        {kicker}
      </p>
      <h2 className='mt-3 text-balance font-display text-3xl font-semibold sm:text-4xl'>
        {title}
      </h2>
      {intro ? (
        <p
          className={`mt-4 text-base leading-relaxed ${dark ? "text-canvas/80" : "text-ink-muted"}`}
        >
          {intro}
        </p>
      ) : null}
    </div>
  );
}

function ServiceIcon({ name }: { name: ServiceKey }) {
  const paths: Record<ServiceKey, ReactNode> = {
    catalogue: (
      <>
        <rect x='3.5' y='3.5' width='7' height='7' rx='1.5' />
        <rect x='13.5' y='3.5' width='7' height='7' rx='1.5' />
        <rect x='3.5' y='13.5' width='7' height='7' rx='1.5' />
        <rect x='13.5' y='13.5' width='7' height='7' rx='1.5' />
      </>
    ),
    book: (
      <>
        <path d='M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z' />
        <path d='M12 6.5v13' />
      </>
    ),
    customize: (
      <>
        <path d='M4 7h9M17 7h3M4 17h3M11 17h9' />
        <circle cx='15' cy='7' r='2' />
        <circle cx='9' cy='17' r='2' />
      </>
    ),
    quote: (
      <>
        <path d='M6.5 3.5h8l4 4v13h-12z' />
        <path d='M14.5 3.5v4h4M9.5 12h6M9.5 16h6' />
      </>
    ),
    calculator: (
      <>
        <path d='M12 3.5 20 8v8l-8 4.5L4 16V8z' />
        <path d='m4 8 8 4.5L20 8M12 12.5v8' />
      </>
    ),
    account: (
      <>
        <circle cx='12' cy='8.5' r='4' />
        <path d='M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5' />
      </>
    ),
  };
  return (
    <svg
      viewBox='0 0 24 24'
      className='h-6 w-6'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.5'
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden='true'
    >
      {paths[name]}
    </svg>
  );
}

function ServicesSection({ home }: { home: HomeText }) {
  return (
    <section className='mx-auto max-w-7xl px-6 pb-16 pt-16 sm:pt-20'>
      <SectionHeading
        kicker={home.services.kicker}
        title={home.services.title}
        intro={home.services.intro}
      />
      <ul className='mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
        {SERVICES.map(({ key, href }) => {
          const item = home.services.items[key];
          return (
            <li key={key}>
              <Link
                href={href}
                className='group flex h-full gap-4 rounded-xl border border-line bg-white p-6 transition hover:border-forest/50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest'
              >
                <span className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-forest/10 text-forest'>
                  <ServiceIcon name={key} />
                </span>
                <span className='min-w-0'>
                  <span className='block font-display text-lg font-semibold text-ink'>
                    {item.title}
                  </span>
                  <span className='mt-1 block text-sm leading-relaxed text-ink-muted'>
                    {item.text}
                  </span>
                </span>
                <span
                  className='ml-auto self-center text-forest transition-transform group-hover:translate-x-1'
                  aria-hidden='true'
                >
                  →
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function FamiliesSection({
  home,
  families,
}: {
  home: HomeText;
  families: HomeFamily[];
}) {
  if (!families.length) return null;
  return (
    <section className='mx-auto max-w-7xl px-6 pb-16'>
      <SectionHeading kicker={home.families.kicker} title={home.families.title} />
      <ul className='mt-10 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-5'>
        {families.map((family) => {
          const item = home.families.items[family.slug as FamilySlug];
          const name = family.name || item?.name || family.slug;
          const description = family.description || item?.text || "";
          return (
            <li key={family.slug} className='flex'>
              <Link
                href={`/catalogue?category=${encodeURIComponent(family.slug)}`}
                className='group flex w-full flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest'
              >
                <span className='relative block aspect-[4/5] overflow-hidden rounded-xl bg-sand'>
                  {family.image ? (
                    <img
                      src={safeImageSrc(family.image)}
                      onError={useImageFallback}
                      alt={name}
                      className='h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]'
                    />
                  ) : (
                    <span className='flex h-full items-center justify-center p-4 text-center font-display text-xl font-semibold text-ink/60'>
                      {name}
                    </span>
                  )}
                </span>
                <span className='mt-4 block font-display text-lg font-semibold text-ink'>
                  {name}
                </span>
                <span className='mt-1 line-clamp-3 text-sm leading-relaxed text-ink-muted'>
                  {description}
                </span>
                <span className='mt-auto block pt-2 text-xs uppercase tracking-[0.16em] text-forest'>
                  {family.count > 0
                    ? `${home.families.count(family.count)} · ${home.families.view}`
                    : home.families.view}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ProcessSection({ home }: { home: HomeText }) {
  return (
    <section className='bg-forest text-canvas'>
      <div className='mx-auto max-w-7xl px-6 py-20'>
        <SectionHeading kicker={home.process.kicker} title={home.process.title} dark />
        <ol className='mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-8'>
          {home.process.steps.map((step, index) => (
            <li key={step.title} className='border-t border-canvas/20 pt-6'>
              <span className='font-display text-sm font-semibold text-jute'>
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className='mt-3 font-display text-lg font-semibold'>
                {step.title}
              </h3>
              <p className='mt-2 text-sm leading-relaxed text-canvas/75'>
                {step.text}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function CustomizeSection({
  home,
  language,
  colours,
}: {
  home: HomeText;
  language: Language;
  colours: PreviewColour[];
}) {
  return (
    <section className='mx-auto max-w-7xl px-6 py-20'>
      <div className='grid items-center gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16'>
        <ColourPreview language={language} colours={colours} />
        <div>
          <SectionHeading
            kicker={home.customize.kicker}
            title={home.customize.title}
            intro={home.customize.intro}
          />
          <ul className='mt-6 flex flex-wrap gap-2'>
            {home.customize.options.map((option) => (
              <li
                key={option}
                className='rounded-full border border-line bg-white px-4 py-2 text-sm text-ink'
              >
                {option}
              </li>
            ))}
          </ul>
          <p className='mt-4 text-sm text-ink-muted'>{home.customize.note}</p>
          <div className='mt-8 flex flex-wrap gap-3'>
            <Link href='/products?customizable=true' className={primaryButton}>
              {home.customize.cta}
            </Link>
            <Link href='/contact' className={secondaryButton}>
              {home.customize.secondary}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function ToolsSection({ home, language }: { home: HomeText; language: Language }) {
  return (
    <section className='mx-auto max-w-7xl px-6 pb-16'>
      <div className='grid gap-10 rounded-xl border border-line bg-white p-8 sm:p-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start'>
        <div>
          <SectionHeading
            kicker={home.tools.kicker}
            title={home.tools.title}
            intro={home.tools.intro}
          />
          <ul className='mt-6 space-y-3'>
            {home.tools.points.map((point) => (
              <li key={point} className='flex gap-3 text-sm leading-relaxed text-ink'>
                <svg
                  viewBox='0 0 20 20'
                  className='mt-0.5 h-5 w-5 shrink-0 text-forest'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='1.8'
                  aria-hidden='true'
                >
                  <path d='m4.5 10.5 3.5 3.5 7.5-8' strokeLinecap='round' strokeLinejoin='round' />
                </svg>
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <div className='mt-8'>
            <Link href='/import-calculator' className={primaryButton}>
              {home.tools.cta}
            </Link>
          </div>
          <p className='mt-6 border-t border-line pt-4 text-xs text-ink-muted'>
            {home.tools.disclaimer}
          </p>
        </div>
        <CbmEstimator language={language} />
      </div>
    </section>
  );
}

function CatalogueBand({ home }: { home: HomeText }) {
  return (
    <section className='mx-auto max-w-7xl px-6 pb-16'>
      <div className='flex flex-col gap-6 rounded-xl bg-sand/50 px-8 py-10 md:flex-row md:items-center md:justify-between'>
        <div className='max-w-xl'>
          <h2 className='font-display text-2xl font-semibold sm:text-3xl'>
            {home.catalogue.title}
          </h2>
          <p className='mt-3 text-sm leading-relaxed text-ink-muted'>
            {home.catalogue.text}
          </p>
        </div>
        <div className='flex flex-wrap gap-3'>
          <Link href='/catalogue/book' className={primaryButton}>
            {home.catalogue.book}
          </Link>
          <a
            href='/api/v1/catalogue/export-pdf'
            download='gbl-jute-catalogue.pdf'
            className={secondaryButton}
          >
            {home.catalogue.pdf}
          </a>
        </div>
      </div>
    </section>
  );
}

function ArrowIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox='0 0 20 20'
      className={`h-4 w-4 ${className}`}
      fill='none'
      stroke='currentColor'
      strokeWidth='1.8'
      aria-hidden='true'
    >
      <path d='M4 10h11m-4-4.5L15.5 10 11 14.5' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
  );
}

/** Certificates as compact document cards: proof first, no oversized tiles. */
function CredentialsSection({
  home,
  title,
  certificates,
}: {
  home: HomeText;
  title: string;
  certificates: CmsCertificate[];
}) {
  return (
    <section className='mx-auto max-w-7xl px-6 pb-16 pt-4'>
      <div className='grid gap-10 border-t border-line pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14'>
        <SectionHeading kicker={home.proof.kicker} title={title} intro={home.proof.intro} />
        <ul className='grid content-start gap-4 sm:grid-cols-2'>
          {certificates.map((item) => (
            <li key={item._id} className='min-w-0'>
              <a
                href={safeImageSrc(item.image)}
                target='_blank'
                rel='noopener noreferrer'
                className='group flex h-full gap-4 rounded-xl border border-line bg-white p-4 transition-colors hover:border-forest/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest'
              >
                <span className='relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-md border border-line bg-canvas sm:w-24'>
                  <img
                    src={safeImageSrc(item.image)}
                    onError={useImageFallback}
                    alt=''
                    loading='lazy'
                    className='h-full w-full object-contain p-1 transition-transform duration-500 group-hover:scale-[1.04]'
                  />
                </span>
                <span className='flex min-w-0 flex-1 flex-col'>
                  {item.issuer ? (
                    <span className='text-[11px] uppercase tracking-[0.16em] text-sage-dark'>
                      {item.issuer}
                    </span>
                  ) : null}
                  <span className='mt-1 font-display text-lg font-semibold leading-snug text-ink'>
                    {item.title}
                  </span>
                  {item.description ? (
                    <span className='mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-muted'>
                      {item.description}
                    </span>
                  ) : null}
                  <span className='mt-auto inline-flex items-center gap-1.5 pt-3 text-xs font-semibold uppercase tracking-[0.16em] text-forest'>
                    {home.proof.view}
                    <ArrowIcon className='transition-transform group-hover:translate-x-0.5' />
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Blog as an editorial spread: one featured article, the next ones as a short list. */
function JournalSection({
  home,
  title,
  readMore,
  language,
  posts,
}: {
  home: HomeText;
  title: string;
  readMore: string;
  language: Language;
  posts: CmsBlog[];
}) {
  const [featured, ...rest] = posts;
  if (!featured) return null;
  const date = (value?: string | null) =>
    value
      ? new Date(value).toLocaleDateString(LOCALE_INTL[language], {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : null;
  const featuredDate = date(featured.publishedAt);

  return (
    <section className='border-y border-line bg-white'>
      <div className='mx-auto max-w-7xl px-6 py-16 sm:py-20'>
        <div className='flex flex-wrap items-end justify-between gap-x-6 gap-y-4'>
          <SectionHeading kicker={home.journal.kicker} title={title} intro={home.journal.intro} />
          <ViewAllLink href='/blog'>
            <LocaleText language={language} texts={dictTexts((d) => d.home.blogViewAll)} />
          </ViewAllLink>
        </div>

        <div
          className={`mt-10 grid gap-10 ${
            rest.length ? "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-14" : ""
          }`}
        >
          <article className='group grid items-center gap-6 sm:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] sm:gap-8'>
            <Link
              href={`/blog/${featured.slug}`}
              className='block overflow-hidden rounded-xl bg-canvas'
              tabIndex={-1}
              aria-hidden='true'
            >
              {featured.image ? (
                <img
                  src={safeImageSrc(featured.image)}
                  onError={useImageFallback}
                  alt=''
                  loading='lazy'
                  className='aspect-[4/5] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]'
                />
              ) : (
                <span className='block aspect-[4/5] w-full bg-sand/60' />
              )}
            </Link>
            <div className='min-w-0'>
              {featuredDate ? (
                <p className='text-[11px] uppercase tracking-[0.16em] text-ink-muted'>
                  {featuredDate}
                </p>
              ) : null}
              <h3 className='mt-3 font-display text-2xl font-semibold leading-tight sm:text-3xl'>
                <Link href={`/blog/${featured.slug}`} className='hover:text-forest'>
                  {featured.title}
                </Link>
              </h3>
              {featured.excerpt ? (
                <p className='mt-4 line-clamp-4 text-base leading-relaxed text-ink-muted'>
                  {featured.excerpt}
                </p>
              ) : null}
              <Link
                href={`/blog/${featured.slug}`}
                className='mt-6 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-forest'
              >
                {readMore}
                <ArrowIcon className='transition-transform group-hover:translate-x-0.5' />
              </Link>
            </div>
          </article>

          {rest.length ? (
            <ul className='divide-y divide-line border-t border-line lg:border-t-0'>
              {rest.map((post) => {
                const postDate = date(post.publishedAt);
                return (
                  <li key={post._id}>
                    <Link
                      href={`/blog/${post.slug}`}
                      className='group flex gap-4 py-5 first:pt-5 lg:first:pt-0'
                    >
                      <span className='block aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-lg bg-canvas'>
                        {post.image ? (
                          <img
                            src={safeImageSrc(post.image)}
                            onError={useImageFallback}
                            alt=''
                            loading='lazy'
                            className='h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]'
                          />
                        ) : null}
                      </span>
                      <span className='min-w-0'>
                        {postDate ? (
                          <span className='block text-[11px] uppercase tracking-[0.16em] text-ink-muted'>
                            {postDate}
                          </span>
                        ) : null}
                        <span className='mt-1.5 line-clamp-2 block font-display text-lg font-semibold leading-snug text-ink group-hover:text-forest'>
                          {post.title}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function FinalCta({ home }: { home: HomeText }) {
  return (
    <section className='bg-forest-deep text-canvas'>
      <div className='mx-auto flex max-w-7xl flex-col gap-8 px-6 py-20 md:flex-row md:items-center md:justify-between'>
        <div className='max-w-2xl'>
          <h2 className='font-display text-3xl font-semibold sm:text-4xl'>
            {home.final.title}
          </h2>
          <p className='mt-4 text-base leading-relaxed text-canvas/80'>
            {home.final.text}
          </p>
        </div>
        <div className='flex flex-wrap gap-3'>
          <Link
            href='/quote'
            className='inline-flex min-h-11 items-center justify-center rounded-full bg-canvas px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-forest-deep transition-colors hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas'
          >
            {home.final.quote}
          </Link>
          <Link
            href='/register'
            className='inline-flex min-h-11 items-center justify-center rounded-full border border-canvas/60 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas transition-colors hover:border-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas'
          >
            {home.final.register}
          </Link>
        </div>
      </div>
    </section>
  );
}
