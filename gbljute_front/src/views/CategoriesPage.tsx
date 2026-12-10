"use client";

import Link from "next/link";
import { useAppSelector } from "@/store";
import { useGetCategoryTreeQuery } from "@/services/api";
import { t } from "@/i18n/dictionary";
import { categoryDisplayName } from "@/utils/categoryDisplay";
import { categoryHref } from "@/utils/product";
import type { Category, Language } from "@/types";

const hatch = {
  backgroundImage:
    "repeating-linear-gradient(-32deg, transparent, transparent 11px, rgba(0, 0, 0, 0.38) 11px, rgba(0, 0, 0, 0.38) 12px)",
};

function collectionCount(category?: Category) {
  return category?.children?.length ?? category?.subCategoryCount ?? 0;
}

function CirclePhoto({
  src,
  alt,
  className = "",
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  return (
    <div className={`overflow-hidden rounded-full bg-[#e9e8f1] ${className}`}>
      {src ? (
        <img src={src} alt={alt} className='h-full w-full object-cover' />
      ) : (
        <span className='flex h-full items-center justify-center px-3 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-ink/50'>
          {alt}
        </span>
      )}
    </div>
  );
}

function GridCard({
  category,
  language,
  cta,
}: {
  category: Category;
  language: Language;
  cta: string;
}) {
  const name = categoryDisplayName(category, language);
  return (
    <Link
      href={categoryHref(category)}
      className='group flex flex-col items-center px-4 py-8 text-center'
    >
      <CirclePhoto
        src={category.image}
        alt={name}
        className='h-36 w-36 ring-4 ring-white/70 transition duration-300 group-hover:scale-[1.03] sm:h-40 sm:w-40'
      />
      <h3 className='mt-5 text-[13px] font-bold uppercase tracking-[0.14em] text-ink'>
        {name}
      </h3>
      {category.description ? (
        <p className='mt-2 line-clamp-2 max-w-[16rem] text-[12px] leading-relaxed text-ink-muted'>
          {category.description}
        </p>
      ) : null}
      <p className='mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink'>
        {cta}
      </p>
    </Link>
  );
}

export function CategoriesPage({
  categories: initialCategories,
}: {
  categories: Category[];
}) {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data: treeData } = useGetCategoryTreeQuery();
  const categories = (treeData?.data ?? initialCategories).filter(
    (item) => !item.parentCategory,
  );

  const [featured, spotlight, ...rest] = categories;
  const strip = rest.slice(0, 3);
  const footerVisual = categories[categories.length - 1] ?? featured;
  const featuredCount = collectionCount(featured);

  if (!categories.length) {
    return (
      <section className='mx-auto max-w-6xl px-6 py-1'>
        <p className='text-ink-muted'>{copy.catalog.empty}</p>
      </section>
    );
  }

  return (
    <div className='overflow-x-clip bg-white text-ink'>
      <section className='relative mx-auto max-w-full pb-10'>
        {featured ? (
          <div className='relative w-full'>
            <Link href={categoryHref(featured)} className='block'>
              <div className='aspect-[16/9] overflow-hidden bg-[#DCD0C0] sm:aspect-[2/1]'>
                {featured.image ? (
                  <img
                    src={featured.image}
                    alt={categoryDisplayName(featured, language)}
                    className='h-full w-full object-fit-cover'
                  />
                ) : null}
              </div>
            </Link>
            <div className='absolute -end-2 top-[18%] flex flex-col items-center gap-3 sm:end-6 sm:top-[22%]'>
              <Link
                href={categoryHref(featured)}
                className='flex h-28 w-28 items-center justify-center rounded-full bg-[#DCD0C0] text-center text-[11px] font-bold uppercase leading-tight tracking-[0.14em] text-white sm:h-36 sm:w-36 sm:text-sm p-2'
              >
                {copy.categoriesPage.collections.replace(
                  "{n}",
                  String(featuredCount || categories.length),
                )}
              </Link>
              <span className='flex h-16 w-16 items-center justify-center rounded-full bg-ink text-center text-[9px] font-semibold uppercase tracking-[0.14em] text-white sm:h-[4.5rem] sm:w-[4.5rem] sm:text-[10px]'>
                {copy.categoriesPage.featured}
              </span>
            </div>
          </div>
        ) : null}
      </section>

      {spotlight ? (
        <section className='relative overflow-hidden bg-[#f6ecdf] py-14'>
          <div
            className='pointer-events-none absolute inset-0 opacity-70'
            style={hatch}
          />
          <div
            className='pointer-events-none absolute -top-16 start-0 h-32 w-full bg-white'
            style={{ clipPath: "polygon(0 0, 100% 0, 100% 40%, 0 100%)" }}
          />
          <Link
            href={categoryHref(spotlight)}
            className='relative mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 sm:flex-row sm:items-center'
          >
            <CirclePhoto
              src={spotlight.image}
              alt={categoryDisplayName(spotlight, language)}
              className='h-40 w-40 shrink-0 ring-8 ring-white/40 sm:h-48 sm:w-48'
            />
            <div className='max-w-md'>
              <h2 className='font-display text-2xl font-semibold italic text-ink'>
                {categoryDisplayName(spotlight, language)}
              </h2>
              {spotlight.description ? (
                <p className='mt-2 text-sm leading-relaxed text-ink/70'>
                  {spotlight.description}
                </p>
              ) : null}
              <p className='mt-4 text-xs font-bold uppercase tracking-[0.18em] text-ink'>
                {copy.categoriesPage.viewProducts}
              </p>
            </div>
          </Link>
        </section>
      ) : null}

      {strip.length > 0 ? (
        <section className='bg-ink text-white'>
          <div className='mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-3 sm:gap-0'>
            {strip.map((category, index) => (
              <Link
                key={category._id}
                href={categoryHref(category)}
                className={`flex flex-col items-center px-6 text-center ${
                  index > 0 ? "sm:border-s sm:border-white/25" : ""
                }`}
              >
                <CirclePhoto
                  src={category.image}
                  alt={categoryDisplayName(category, language)}
                  className='h-28 w-28 ring-2 ring-white/20 sm:h-32 sm:w-32'
                />
                <h3 className='mt-5 text-[12px] font-bold uppercase tracking-[0.16em]'>
                  {categoryDisplayName(category, language)}
                </h3>
                {category.description ? (
                  <p className='mt-2 line-clamp-2 text-[12px] leading-relaxed text-white/65'>
                    {category.description}
                  </p>
                ) : null}
                <p className='mt-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#cfcaf0]'>
                  {copy.categoriesPage.viewProducts}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className='relative bg-white'>
        <div
          className='pointer-events-none absolute inset-x-0 top-[42%] h-[38%] bg-[#f6ecdf]'
          style={{
            ...hatch,
            clipPath: "polygon(0 18%, 100% 0, 100% 82%, 0 100%)",
          }}
        />
        <div className='relative mx-auto grid max-w-6xl sm:grid-cols-2 lg:grid-cols-3'>
          {categories.map((category) => (
            <GridCard
              key={category._id}
              category={category}
              language={language}
              cta={copy.categoriesPage.viewProducts}
            />
          ))}
          <Link
            href='/products'
            className='group flex flex-col items-center px-4 py-8 text-center'
          >
            <div className='flex h-36 w-36 items-center justify-center rounded-full bg-ink text-white ring-4 ring-white/70 transition duration-300 group-hover:scale-[1.03] sm:h-40 sm:w-40'>
              <span className='max-w-[7rem] text-[11px] font-bold uppercase leading-tight tracking-[0.16em]'>
                {copy.categoriesPage.shopAll}
              </span>
            </div>
            <h3 className='mt-5 text-[13px] font-bold uppercase tracking-[0.14em] text-ink'>
              {copy.nav.shop}
            </h3>
            <p className='mt-2 line-clamp-2 max-w-[16rem] text-[12px] leading-relaxed text-ink-muted'>
              {copy.categoriesPage.subtitle}
            </p>
            <p className='mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink'>
              {copy.home.viewAll}
            </p>
          </Link>
        </div>
      </section>

      <section className='relative overflow-hidden'>
        <div className='grid min-h-[280px] bg-ink lg:grid-cols-[1.2fr_0.8fr]'>
          <div className='flex flex-col justify-center px-8 py-14 text-white sm:px-12'>
            <h2 className='font-display text-3xl font-semibold italic sm:text-4xl'>
              {copy.home.b2bTitle}
            </h2>
            <p className='mt-4 max-w-md text-sm leading-relaxed text-white/70'>
              {copy.home.b2bBody}
            </p>
            <Link
              href='/wholesale'
              className='mt-6 inline-flex text-xs font-bold uppercase tracking-[0.18em] text-[#cfcaf0]'
            >
              {copy.hero.wholesale}
            </Link>
          </div>
          <div className='relative min-h-[220px] bg-[#f6ecdf]'>
            <div
              className='pointer-events-none absolute inset-0'
              style={hatch}
            />
            <div
              className='absolute inset-y-0 start-0 w-24 bg-ink'
              style={{ clipPath: "polygon(0 0, 100% 0, 0 100%)" }}
            />
            {footerVisual ? (
              <Link
                href={categoryHref(footerVisual)}
                className='absolute end-[12%] top-1/2 -translate-y-1/2'
              >
                <CirclePhoto
                  src={footerVisual.image}
                  alt={categoryDisplayName(footerVisual, language)}
                  className='h-40 w-40 ring-8 ring-white/30 sm:h-52 sm:w-52'
                />
              </Link>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
