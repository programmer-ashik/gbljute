import { CatalogImage } from "@/components/product/CatalogImage";
import { CatalogueFilters } from "@/components/catalogue/CatalogueFilters";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { catalogueFetch, type CatalogueResult } from "@/lib/familyCatalogue";
import { getRequestLanguage } from "@/lib/language";
import { catalogueText, type CatalogueCopyKey } from "@/i18n/catalogue";
import type { Metadata } from "next";

type EditorialData = {
  categories: {
    slug: string;
    name: string;
    description: string;
    image: string;
    heroSection: { imageUrl: string };
  }[];
};

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  return {
    title: `${catalogueText(language, "digitalCatalogue")} | GBL Jute`,
    description: catalogueText(language, "catalogueIntroduction"),
  };
}
type Search = Record<string, string | string[] | undefined>;
const keys = [
  "search",
  "category",
  "attribute",
  "value",
  "sort",
  "page",
  "material",
  "color",
  "shape",
  "weave",
  "minWidth",
  "maxWidth",
  "minWeight",
  "maxWeight",
  "minGsm",
  "maxGsm",
  "maxMoq",
  "maxLeadTime",
  "customizable",
  "available",
];
export default async function Catalogue({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const language = await getRequestLanguage();
  const text = (key: CatalogueCopyKey) => catalogueText(language, key);
  const input = await searchParams;
  const qs = new URLSearchParams();
  for (const key of keys)
    if (typeof input[key] === "string" && input[key]) qs.set(key, input[key]);
  const [result, editorial] = await Promise.all([
    catalogueFetch<CatalogueResult>("?" + qs),
    catalogueFetch<EditorialData>("/pages"),
  ]);
  if (!result) throw new Error("Catalogue unavailable");
  if (
    result.canonicalCategory &&
    result.canonicalCategory !== qs.get("category")
  ) {
    qs.set("category", result.canonicalCategory);
    permanentRedirect("/catalogue?" + qs);
  }
  const href = (updates: Record<string, string>) => {
    const n = new URLSearchParams(qs);
    Object.entries(updates).forEach(([k, v]) =>
      v ? n.set(k, v) : n.delete(k),
    );
    return "/catalogue?" + n;
  };
  const families = result.categories.filter((c) => c.family === c.slug || c.depth === 1);
  const familyCards =
    editorial?.categories.map((category) => ({
      slug: category.slug,
      name: category.name,
      description: category.description,
      image: category.heroSection.imageUrl || category.image,
    })) ??
    families.map((category) => ({
      slug: category.slug,
      name: category.name,
      description: "",
      image: "",
    }));
  const children = result.categories.filter(
    (c) => c.family && c.family !== c.slug,
  );
  const iconActionClassName =
    "group relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#000000]/30 text-[#000000] transition-colors hover:bg-[#000000] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000]";
  const tooltipClassName =
    "pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-max max-w-48 -translate-x-1/2 rounded bg-[#000000] px-2 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100";
  return (
    <main className='min-h-screen bg-canvas text-[#000000]'>
      <header className='border-b border-[#d8d4c9] px-5 pt-16 pb-8 text-center'>
        <p className='mb-3 text-xs font-semibold uppercase tracking-[.24em]'>
          GBL Jute· {text("wholesaleCollection")}
        </p>
        <h1 className='font-display text-3xl sm:text-4xl md:text-6xl'>
          {text("digitalCatalogue")}
        </h1>
        <p className='mx-auto mt-5 max-w-2xl text-[#53645d]'>
          {text("catalogueIntroduction")}
        </p>

        <div className='mt-7 flex flex-wrap justify-center gap-3'>
          <Link
            aria-label={text("openBookView")}
            className='group relative inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#000000] text-white transition-colors hover:bg-[#36594e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000]'
            href='/catalogue/book'
          >
            <svg
              viewBox='0 0 24 24'
              className='h-5 w-5'
              fill='none'
              aria-hidden='true'
            >
              <path
                d='M12 6.5C9.8 4.7 6.8 4 3.5 4v14c3.3 0 6.3.7 8.5 2.5m0-14C14.2 4.7 17.2 4 20.5 4v14c-3.3 0-6.3.7-8.5 2.5m0-14v14'
                stroke='currentColor'
                strokeWidth='1.6'
                strokeLinecap='round'
                strokeLinejoin='round'
              />
            </svg>
            <span aria-hidden='true' className={tooltipClassName}>{text("openBookView")}</span>
          </Link>
          <a
            aria-label={text("previewPdf")}
            className={iconActionClassName}
            target='_blank'
            rel='noopener noreferrer'
            href={
              "/api/v1/catalogue/export-pdf" +
              (qs.get("category")
                ? "?category=" + encodeURIComponent(qs.get("category")!)
                : "")
            }
          >
            <svg
              viewBox='0 0 24 24'
              className='h-5 w-5'
              fill='none'
              aria-hidden='true'
            >
              <path
                d='M6 3.5h8l4 4V20H6zM14 3.5V8h4'
                stroke='currentColor'
                strokeWidth='1.5'
                strokeLinejoin='round'
              />
              <text
                x='7.2'
                y='16'
                fill='currentColor'
                stroke='none'
                fontSize='5.5'
                fontWeight='700'
              >
                PDF
              </text>
            </svg>
            <span aria-hidden='true' className={tooltipClassName}>{text("previewPdf")}</span>
          </a>
          <a
            aria-label={text("downloadQr")}
            className={iconActionClassName}
            href={
              "/api/v1/catalogue/qr.svg?target=" +
              (qs.get("category")
                ? "category&category=" + encodeURIComponent(qs.get("category")!)
                : "catalogue") +
              "&download=true"
            }
          >
            <svg
              viewBox='0 0 24 24'
              className='h-5 w-5'
              fill='none'
              aria-hidden='true'
            >
              <path
                d='M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM19 14v3m-5 4h3m2-3v3h3'
                stroke='currentColor'
                strokeWidth='1.6'
                strokeLinecap='round'
                strokeLinejoin='round'
              />
            </svg>
            <span aria-hidden='true' className={tooltipClassName}>{text("downloadQr")}</span>
          </a>
          <a
            aria-label={text("pdfQr")}
            className={iconActionClassName}
            href={
              "/api/v1/catalogue/qr.svg?target=pdf" +
              (qs.get("category")
                ? "&category=" + encodeURIComponent(qs.get("category")!)
                : "") +
              "&download=true"
            }
          >
            <svg
              viewBox='0 0 24 24'
              className='h-5 w-5'
              fill='none'
              aria-hidden='true'
            >
              <path
                d='M5 3.5h9l5 5V20H5zM14 3.5V9h5M8 13h2v2H8zM13 13h3v3h-3zM8 17h2v2H8zM17 17v2'
                stroke='currentColor'
                strokeWidth='1.5'
                strokeLinecap='round'
                strokeLinejoin='round'
              />
            </svg>
            <span aria-hidden='true' className={tooltipClassName}>{text("pdfQr")}</span>
          </a>
        </div>
      </header>
      <div className='mx-auto max-w-full px-5 py-10'>
        <section aria-label={text("productFamilies")} className='mb-10'>
          <div className='mb-5 flex items-end justify-between gap-4'>
            <div>
              <p className='text-xs font-semibold uppercase tracking-[0.2em] text-[#708077]'>
                GBL JUTE
              </p>
              <h2 className='mt-2 font-display text-3xl'>
                {text("productFamilies")}
              </h2>
            </div>
          </div>
          <div className='grid gap-1 grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
            {familyCards.map((family) => {
              const coverImage = family.image;
              return (
                <article
                  key={family.slug}
                  className='flex h-full flex-col overflow-hidden rounded-sm border border-[#d8d4c9] bg-white shadow-sm'
                >
                  <div className='aspect-[4/5] overflow-hidden bg-[#ece8df]'>
                    {coverImage ? (
                      <CatalogImage
                        src={coverImage}
                        alt={family.name}
                        width={800}
                        height={1000}
                        className='h-full w-full object-cover'
                      />
                    ) : (
                      <div className='flex h-full items-center justify-center px-4 text-center text-xs tracking-widest text-[#708077]'>
                        GBL JUTE · {family.name}
                      </div>
                    )}
                  </div>
                  <div className='flex flex-1 flex-col'>
                    <div className='p-4'>
                      <h3 className='line-clamp-2 font-display text-lg sm:text-xl'>{family.name}</h3>
                      <p className='mt-2 line-clamp-2 text-sm leading-relaxed text-[#607168] sm:line-clamp-3'>
                        {family.description}
                      </p>
                    </div>
                    <a
                      href={`/api/v1/catalogue/export-pdf?category=${encodeURIComponent(family.slug)}`}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='mt-auto inline-flex w-full items-center justify-center gap-2 bg-[#000000] py-2.5 text-sm font-semibold text-white hover:bg-[#36594e]'
                    >
                      <svg
                        viewBox='0 0 24 24'
                        className='h-4 w-4'
                        fill='none'
                        aria-hidden='true'
                      >
                        <path
                          d='M12 3v12m0 0 4-4m-4 4-4-4M5 19h14'
                          stroke='currentColor'
                          strokeWidth='1.7'
                          strokeLinecap='round'
                          strokeLinejoin='round'
                        />
                      </svg>
                      {text("previewPdf")}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
        <div className='mb-8 flex min-w-0 items-center gap-2 rounded-full border border-[#d8d4c9] p-1 lg:items-start lg:justify-between lg:rounded-none lg:border-0 lg:p-0'>
          <nav
            aria-label={text("productFamilies")}
            className='no-scrollbar flex min-w-0 flex-1 flex-nowrap gap-1 overflow-x-auto lg:flex-wrap lg:overflow-visible'
          >
            <Link
              href={href({ category: "", page: "" })}
              className={
                "shrink-0 rounded-full border px-3 py-2 text-xs lg:px-4 lg:text-sm " +
                (!qs.get("category")
                  ? "border-[#000000] bg-[#000000] text-white"
                  : "border-[#d8d4c9]")
              }
            >
              {text("allProducts")}
            </Link>
            {families.map((c) => (
              <Link
                key={c.slug}
                href={href({ category: c.slug, page: "" })}
                className={
                  "shrink-0 rounded-full border px-3 py-2 text-xs lg:px-4 lg:text-sm " +
                  (qs.get("category") === c.slug
                    ? "border-[#000000] bg-[#000000] text-white"
                    : "border-[#d8d4c9]")
                }
              >
                {c.name}{result.familyCounts?.[c.slug] !== undefined ? (
                  <span className='opacity-70'> ({result.familyCounts[c.slug]})</span>
                ) : null}
              </Link>
            ))}
          </nav>
          <div className='shrink-0 border-l border-[#d8d4c9] pl-2 lg:border-0 lg:pl-0'>
            <CatalogueFilters
              query={qs.toString()}
              result={result}
              language={language}
            />
          </div>
        </div>
        {children.filter((c) => c.family === qs.get("category")).length > 0 && (
          <nav
            aria-label={text("subcategories")}
            className='mb-7 flex flex-wrap gap-2'
          >
            {children
              .filter((c) => c.family === qs.get("category"))
              .map((c) => (
                <Link
                  className='rounded border border-[#d8d4c9] px-3 py-2 text-sm'
                  href={href({ category: c.slug, page: "" })}
                  key={c.slug}
                >
                  {c.name}
                </Link>
              ))}
          </nav>
        )}
        <section>
          <div className='mb-5 flex flex-wrap items-center justify-between gap-3'>
            <p aria-live='polite' className='text-sm'>
              {result.total} {text("products")}
            </p>
          </div>
          {result.data.length ? (
            <div className='grid grid-cols-2 gap-1 md:grid-cols-5 xl:grid-cols-5'>
              {result.data.map((p) => {
                const detailHref = p.variants[0]?.sku
                  ? `/catalogue/variants/${encodeURIComponent(p.variants[0].sku)}`
                  : null;
                const title = (
                  <h2
                    className='line-clamp-2 h-[2.6rem] break-words overflow-hidden font-display text-[15px] leading-snug text-[#000000] transition-colors group-hover:text-[#365347]'
                    title={p.name}
                  >
                    {p.name}
                  </h2>
                );

                return (
                  <article
                    key={p.id}
                    className='group relative flex h-full flex-col rounded-xl border border-[#e1ded5] bg-white p-3 transition hover:shadow-lg'
                  >
                    <div className='relative aspect-[4/5] overflow-hidden rounded-xl'>
                      {p.image ? (
                        <CatalogImage
                          src={p.image}
                          width={640}
                          height={800}
                          alt={p.name}
                          className='h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]'
                        />
                      ) : (
                        <div className='flex h-full items-center justify-center text-sm text-[#66776d]'>
                          {text("imageUnavailable")}
                        </div>
                      )}
                      {detailHref ? (
                        <Link
                          href={detailHref}
                          aria-label={`${p.name} — ${text("viewDetails")}`}
                          className='absolute inset-0'
                        />
                      ) : null}
                    </div>
                    <p className='text-lg font-bold text-[#000000] text-center'>
                      -
                    </p>
                    <div className='mt-1 flex min-w-0 flex-1 flex-col space-y-1'>
                      <p className='line-clamp-1 text-[11px] uppercase tracking-[0.12em] text-[#708077]'>
                        {families.find((c) => c.slug === p.family)?.name ??
                          p.category}
                      </p>
                      {detailHref ? (
                        <Link href={detailHref} className='block'>
                          {title}
                        </Link>
                      ) : (
                        title
                      )}
                      <p className='text-[11px] uppercase tracking-[0.12em] font-bold text-[#050505]'>
                        {p.itemCode ||
                          (p.variants[0] ? `SKU ${p.variants[0].sku}` : "")}
                      </p>
                      {/* <p className='line-clamp-2 text-sm text-[#607168]'>
                        {p.materials}
                      </p>
                      {p.moq ? (
                        <p className='mt-auto pt-2 text-xs text-[#607168]'>
                          MOQ {p.moq}
                        </p>
                      ) : null} */}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className='rounded-xl border border-[#d8d4c9] bg-white px-8 py-16 text-center'>
              <h2 className='font-display text-2xl'>
                {text("noPublishedProductsFound")}
              </h2>
              <p className='mt-2 text-sm text-[#607168]'>
                {text("adjustFilters")}
              </p>
            </div>
          )}
          <nav
            className='mt-8 flex justify-center gap-4'
            aria-label={text("pages")}
          >
            {result.page > 1 && (
              <Link
                className='rounded border px-4 py-2'
                href={href({ page: String(result.page - 1) })}
              >
                {text("previous")}
              </Link>
            )}
            <span className='p-2'>
              {result.page} /{" "}
              {Math.max(1, Math.ceil(result.total / result.limit))}
            </span>
            {result.page * result.limit < result.total && (
              <Link
                className='rounded border px-4 py-2'
                href={href({ page: String(result.page + 1) })}
              >
                {text("next")}
              </Link>
            )}
          </nav>
        </section>
      </div>
    </main>
  );
}
