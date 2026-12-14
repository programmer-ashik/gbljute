"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useReducedMotion } from "framer-motion";
import HTMLFlipBook from "react-pageflip";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CatalogImage } from "@/components/product/CatalogImage";
import { CatalogueSelect } from "@/components/catalogue/CatalogueSelect";
import {
  catalogueText,
  localizeCatalogueDefault,
  type CatalogueCopyKey,
} from "@/i18n/catalogue";
import { LOCALE_INTL } from "@/i18n/locales";
import type { Language } from "@/types";
import { getAccessToken } from "@/utils/storage";
import type {
  CatalogueProduct,
  CatalogueResult,
  CatalogueTemplate,
} from "@/lib/familyCatalogue";
import { BookGrid } from "./BookGrid";

const ITEMS_PER_PAGE = 4;
export type EditorialData = {
  config: {
    cover: {
      yearLabel: string;
      mainTitle: string;
      subtitle: string;
      heroImage: string;
      leftDecorImage: string;
      rightDecorImage: string;
      footerBrand: string;
      footerEmail: string;
      footerAddress: string;
    };
    overview: {
      blocks: {
        titleHighlight: string;
        titleRest: string;
        description: string;
        image: string;
        bgVariant: "cream" | "sand";
      }[];
    };
    contactPage: {
      title: string;
      subtitle: string;
      email: string;
      phone: string;
      website: string;
      address: string;
      secondaryInfo: string;
      bannerImage: string;
    };
  };
  categories: {
    slug: string;
    name: string;
    description: string;
    image: string;
    heroSection: {
      title: string;
      subtitle: string;
      description: string;
      imageUrl: string;
      enabled: boolean;
    };
  }[];
  products: CatalogueProduct[];
};
type EditorialPage =
  | { kind: "overview" }
  | { kind: "hero"; category: EditorialData["categories"][number] }
  | {
      kind: "products";
      category: EditorialData["categories"][number];
      items: BookItem[];
    };
type Variant = CatalogueProduct["variants"][number];
type BookItem = { product: CatalogueProduct; variant?: Variant };
type StaffPrice = {
  sku: string;
  price: number;
  currency: "EUR";
  priceCode: string;
};
const BookPage = forwardRef<HTMLDivElement, { children: React.ReactNode }>(
  function BookPage({ children }, ref) {
    return (
      <div
        ref={ref}
        className='overflow-hidden border border-[#d8d0c3] bg-[#faf8f3] p-4 shadow-xl sm:p-6'
      >
        {children}
      </div>
    );
  },
);

export default function BookReader({
  result,
  template,
  editorial,
  category,
  search,
  language,
}: {
  result: CatalogueResult;
  template: CatalogueTemplate;
  editorial: EditorialData | null;
  category: string;
  search: string;
  language: Language;
}) {
  const router = useRouter();
  const text = (key: CatalogueCopyKey) => catalogueText(language, key);
  const [page, setPage] = useState(0);
  const flipRef = useRef<{
    pageFlip: () => {
      flip: (page: number) => void;
      flipNext: () => void;
      flipPrev: () => void;
    };
  } | null>(null);
  const [zoom, setZoom] = useState(false);
  const [view, setView] = useState<"grid" | "book">("book");
  const [staffPrices, setStaffPrices] = useState<Record<string, StaffPrice>>(
    {},
  );
  const [downloadingStaffPdf, setDownloadingStaffPdf] = useState(false);
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const [compact, setCompact] = useState(true);
  const [viewportWidth, setViewportWidth] = useState(390);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1119px)");
    const update = () => {
      setCompact(media.matches);
      setViewportWidth(window.innerWidth);
    };
    update();
    media.addEventListener("change", update);
    window.addEventListener("resize", update);
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  const staticPages = Boolean(reduceMotion);
  const items = useMemo<BookItem[]>(
    () =>
      result.data.flatMap((product) =>
        product.variants.length
          ? product.variants.map((variant) => ({ product, variant }))
          : [{ product }],
      ),
    [result.data],
  );
  const editorialPages = useMemo<EditorialPage[]>(() => {
    if (!editorial)
      return Array.from(
        { length: Math.ceil(items.length / ITEMS_PER_PAGE) },
        (_, index) => ({
          kind: "products" as const,
          category: {
            slug: "",
            name: catalogueText(language, "collection"),
            description: "",
            image: "",
            heroSection: {
              title: "",
              subtitle: "",
              description: "",
              imageUrl: "",
              enabled: true,
            },
          },
          items: items.slice(index * 4, index * 4 + 4),
        }),
      );
    const pages: EditorialPage[] = [{ kind: "overview" }];
    for (const cat of editorial.categories) {
      const catItems = editorial.products
        .filter((product) => product.category === cat.slug)
        .flatMap((product) =>
          product.variants.length
            ? product.variants.map((variant) => ({ product, variant }))
            : [{ product }],
        );
      if (cat.heroSection.enabled) pages.push({ kind: "hero", category: cat });
      for (let index = 0; index < catItems.length; index += 4)
        pages.push({
          kind: "products",
          category: cat,
          items: catItems.slice(index, index + 4),
        });
    }
    return pages;
  }, [editorial, items, language]);
  const contentPageCount = editorialPages.length;
  const pageCount = contentPageCount + 2;
  const lastPage = pageCount - 1;
  const lastVisiblePage =
    staticPages || compact || contentPageCount % 2 === 0
      ? lastPage
      : contentPageCount;
  const pageWidth = compact
    ? Math.max(240, Math.min(zoom ? 620 : viewportWidth - 32, 620))
    : zoom
      ? 600
      : 520;
  const pageHeight = compact ? 820 : 700;
  const skus = items
    .map((item) => item.variant?.sku)
    .filter((sku): sku is string => Boolean(sku))
    .join(",");

  useEffect(() => {
    const token = getAccessToken();
    if (!token || !skus) return;
    const controller = new AbortController();
    fetch("/api/v1/catalogue/staff/prices?skus=" + encodeURIComponent(skus), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) =>
        response.ok
          ? (response.json() as Promise<{ data: StaffPrice[] }>)
          : null,
      )
      .then((payload) => {
        if (payload && !controller.signal.aborted)
          setStaffPrices(
            Object.fromEntries(payload.data.map((row) => [row.sku, row])),
          );
      })
      .catch(() => {});
    return () => controller.abort();
  }, [skus]);

  const downloadStaffPdf = async () => {
    const token = getAccessToken();
    if (!token) return;
    setDownloadingStaffPdf(true);
    try {
      const response = await fetch(
        "/api/v1/catalogue/staff/pdf" +
          (category ? "?category=" + encodeURIComponent(category) : ""),
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        },
      );
      if (!response.ok) return;
      const href = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = href;
      link.download = category
        ? `${category}-staff-catalogue.pdf`
        : "staff-catalogue.pdf";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(href), 60_000);
    } finally {
      setDownloadingStaffPdf(false);
    }
  };

  const changePage = useCallback(
    (next: number) => {
      const target = Math.max(0, Math.min(pageCount - 1, next));
      if (target === page) return;
      if (staticPages) setPage(target);
      else flipRef.current?.pageFlip().flip(target);
    },
    [page, pageCount, staticPages],
  );
  const openCatalogue = () => changePage(1);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        if (staticPages) changePage(Math.min(lastPage, page + 1));
        else flipRef.current?.pageFlip().flipNext();
      }
      if (event.key === "ArrowLeft") {
        if (staticPages) changePage(Math.max(0, page - 1));
        else flipRef.current?.pageFlip().flipPrev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [changePage, page, lastPage, staticPages]);

  const config = editorial?.config;
  const picture = (url: string | undefined, alt: string) =>
    url ? (
      <CatalogImage
        src={url}
        alt={alt}
        width={600}
        height={750}
        className='h-full w-full object-cover'
      />
    ) : (
      <div className='flex h-full w-full items-center justify-center bg-[#ede6dd] p-6 text-center text-xs tracking-widest text-[#6e563b]'>
        GBL JUTE · {text("naturalFiberSpain")}
      </div>
    );
  const renderCover = () => (
    <div className='flex h-full min-h-[650px] flex-col bg-[#fbf9f5] text-[#1e1e1e]'>
      <header className='flex justify-between border-b px-5 py-4 text-[10px] font-bold tracking-widest'>
        <span>GBL JUTE</span>
        <span>{text("naturalFiberSpain")}</span>
      </header>
      <div className='px-6 py-5'>
        <p className='text-xs font-bold uppercase tracking-widest text-[#1f8a4c]'>
          {config?.cover.yearLabel}
        </p>
        <h2 className='font-display text-4xl text-[#6e563b] sm:text-5xl'>
          {localizeCatalogueDefault(
            language,
            config?.cover.mainTitle || template.coverTitle,
          )}
        </h2>
        <p className='mt-3 text-sm uppercase tracking-wider'>
          {localizeCatalogueDefault(
            language,
            config?.cover.subtitle || template.coverSubtitle,
          )}
        </p>
      </div>
      <div className='grid min-h-0 flex-1 grid-cols-[1fr_2.5fr_1fr] gap-1 px-4 pb-4'>
        <div className='overflow-hidden'>
          {picture(config?.cover.leftDecorImage, text("decorativeImage"))}
        </div>
        <div className='overflow-hidden'>
          {picture(config?.cover.heroImage, text("catalogueCover"))}
        </div>
        <div className='overflow-hidden'>
          {picture(config?.cover.rightDecorImage, text("decorativeImage"))}
        </div>
      </div>
      <footer className='flex flex-wrap justify-between gap-2 bg-[#5a5a5a] px-5 py-4 text-[10px] text-white'>
        <b>{config?.cover.footerBrand || "GBL JUTE"}</b>
        <span>{config?.cover.footerEmail}</span>
        <span>{config?.cover.footerAddress}</span>
      </footer>
    </div>
  );
  const renderBack = () => (
    <div className='flex h-full min-h-[650px] flex-col bg-[#fbf9f5] p-6 text-[#1e1e1e]'>
      <div className='border-b pb-3 text-xs tracking-widest'>
        GBL JUTE · {text("naturalFiberSpain")}
      </div>
      <div className='mt-6 h-1/3 overflow-hidden'>
        {picture(config?.contactPage.bannerImage, text("closingImage"))}
      </div>
      <div className='mt-8'>
        <h2 className='font-display text-4xl text-[#6e563b]'>
          {localizeCatalogueDefault(
            language,
            config?.contactPage.title || template.backTitle,
          )}
        </h2>
        <p className='mt-4 text-sm'>
          {localizeCatalogueDefault(
            language,
            config?.contactPage.subtitle || template.backText,
          )}
        </p>
        <dl className='mt-8 space-y-3 text-sm'>
          {[
            [text("email"), config?.contactPage.email],
            [text("phoneWhatsapp"), config?.contactPage.phone],
            [text("website"), config?.contactPage.website],
            [text("office"), config?.contactPage.address],
            [text("export"), config?.contactPage.secondaryInfo],
          ]
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div
                key={label}
                className='grid grid-cols-[110px_1fr] gap-2 border-t pt-2'
              >
                <dt className='font-bold text-[#1f8a4c]'>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
      </div>
    </div>
  );
  const renderOverview = () => {
    const blocks = config?.overview.blocks.length
      ? config.overview.blocks
      : editorial?.categories.slice(0, 4).map((cat) => ({
          titleHighlight: text("natural"),
          titleRest: cat.name,
          description: cat.description,
          image: cat.image,
          bgVariant: "cream" as const,
        })) || [];
    return (
      <div className='h-full bg-[#fbf9f5] p-3'>
        <div className='border-b pb-2 text-[10px] uppercase tracking-widest text-[#6e563b]'>
          GBL JUTE · {text("collection").toUpperCase()}
        </div>
        <h2 className='my-3 font-display text-2xl'>{text("collections")}</h2>
        <div className='grid h-[570px] grid-cols-2 grid-rows-2 gap-2'>
          {blocks.slice(0, 4).map((block, index) => (
            <article
              key={index}
              className={
                "flex min-h-0 flex-col overflow-hidden " +
                (index % 2 || block.bgVariant === "sand"
                  ? "bg-[#f2e6d8]"
                  : "bg-[#fbf9f5]")
              }
            >
              <div className='p-3'>
                <p className='text-[10px] font-bold text-[#1f8a4c]'>
                  {block.titleHighlight}
                </p>
                <h3 className='font-display text-lg'>{block.titleRest}</h3>
                <p className='line-clamp-3 text-[10px]'>{block.description}</p>
              </div>
              <div className='min-h-0 flex-1'>
                {picture(block.image, block.titleRest)}
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  };
  const renderHero = (cat: EditorialData["categories"][number]) => (
    <div className='flex h-full flex-col bg-[#fbf9f5] p-4'>
      <div className='border-b pb-3 text-[10px] tracking-widest text-[#6e563b]'>
        GBL JUTE · {cat.name}
      </div>
      <div className='py-8'>
        <p className='text-xs font-bold uppercase tracking-widest text-[#1f8a4c]'>
          {cat.heroSection.subtitle}
        </p>
        <h2 className='mt-2 font-display text-4xl text-[#6e563b]'>
          {cat.heroSection.title}
        </h2>
        <p className='mt-4 text-sm leading-relaxed'>
          {cat.heroSection.description}
        </p>
      </div>
      <div className='min-h-0 flex-1'>
        {picture(cat.heroSection.imageUrl, cat.name)}
      </div>
    </div>
  );
  const pageLabel = (entry?: EditorialPage) =>
    entry?.kind === "hero"
      ? entry.category.name
      : entry?.kind === "overview"
        ? text("collections")
        : entry?.kind === "products"
          ? entry.items[0]?.product.name
          : "";
  const renderPage = (pageNumber: number) => {
    const current = editorialPages[pageNumber - 1];
    if (current?.kind === "overview") return renderOverview();
    if (current?.kind === "hero") return renderHero(current.category);
    const pageItems = current?.kind === "products" ? current.items : [];
    return (
      <div className='flex h-full flex-col bg-[#fbf9f5] p-3 text-[#1e1e1e]'>
        <div className='flex items-center justify-between border-b border-[#d8d0c3] pb-3 text-[10px] uppercase tracking-widest text-[#6e563b]'>
          <span>
            GBL JUTE ·{" "}
            {current?.kind === "products"
              ? current.category.name
              : text("collection")}
          </span>
          <span>
            {pageNumber} / {contentPageCount}
          </span>
        </div>
        <div className='grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2 p-3'>
          {pageItems.map(({ product, variant }, index) => {
            const price = variant && staffPrices[variant.sku];
            const photo = variant?.image || product.image;
            const productHref = variant?.sku
              ? "/catalogue/variants/" + encodeURIComponent(variant.sku)
              : "/products/" + encodeURIComponent(product.id);
            return (
              <article
                key={`${product.id}:${variant?.sku || index}`}
                className='flex min-h-0 min-w-0 flex-col overflow-hidden border border-[#e4ddd2] bg-white'
              >
                {/* image */}
                <div className='h-[145px] shrink-0 bg-[#ede6dd] sm:h-[165px]'>
                  {photo ? (
                    <Link
                      href={productHref}
                      aria-label={`${text("viewDetails")}: ${product.name}`}
                      className='block h-full w-full'
                    >
                      <CatalogImage
                        src={photo}
                        alt={product.name}
                        width={300}
                        height={370}
                        className='h-full w-full object-contain'
                      />
                    </Link>
                  ) : (
                    picture(undefined, product.name)
                  )}
                </div>
                <div className='min-h-0 min-w-0 p-2 sm:p-3'>
                  <p className='text-[9px] font-bold uppercase tracking-wider text-[#1f8a4c]'>
                    {product.itemCode || current?.category.name}
                  </p>
                  <h3
                    title={product.name}
                    className='truncate whitespace-nowrap font-display text-sm leading-tight sm:text-base'
                  >
                    {product.name}
                  </h3>
                  <p className='mt-1 break-words text-[10px] font-semibold '>
                    SKU: {variant?.sku || "—"}
                  </p>
                  {variant?.size && (
                    <p className='text-[10px]'>
                      {text("size")}: {variant.size}
                    </p>
                  )}
                  {variant?.color && (
                    <p className='text-[10px]'>
                      {text("color")}: {variant.color}
                    </p>
                  )}
                  {(variant?.widthCm || variant?.heightCm) && (
                    <p className='text-[10px]'>
                      {text("dimensions")}:{" "}
                      {[variant.widthCm, variant.heightCm, variant.depthCm]
                        .filter((value) => value != null)
                        .join(" × ")}{" "}
                      cm
                    </p>
                  )}
                  {product.materials && (
                    <p className='line-clamp-1 text-[10px]'>
                      {text("material")}: {product.materials}
                      {variant?.attributes?.lamination
                        ? ` (${variant.attributes.lamination})`
                        : ""}
                    </p>
                  )}
                  {price && (
                    <p className='text-[10px] font-semibold'>
                      {new Intl.NumberFormat(LOCALE_INTL[language], {
                        style: "currency",
                        currency: "EUR",
                      }).format(price.price)}{" "}
                      · {price.priceCode}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <div className='pt-2 text-right text-[8px] tracking-widest text-[#baa997]'>
          GBL JUTE / {text("naturalFiberSpain")}
        </div>
      </div>
    );
  };

  return (
    <main className='min-h-screen bg-[#e9e4d7] px-4 py-10 text-[#223b33]'>
      <div className='mx-auto max-w-6xl'>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
          <div>
            <Link className='text-sm underline' href='/catalogue'>
              ← {text("catalogue")}
            </Link>
            <h1 className='font-display text-3xl'>
              {text("digitalCatalogue")}
            </h1>
          </div>
          <button
            type='button'
            onClick={() => setMobileOptionsOpen((open) => !open)}
            aria-expanded={mobileOptionsOpen}
            aria-label={text(
              mobileOptionsOpen ? "closeOptions" : "options",
            )}
            className='rounded border border-[#223b33] px-4 py-2 text-sm sm:hidden'
          >
            {text(mobileOptionsOpen ? "closeOptions" : "options")}
          </button>
          <div className='hidden flex-wrap gap-2 sm:flex'>
            <button
              type='button'
              onClick={() => setView("grid")}
              aria-pressed={view === "grid"}
              className={
                "rounded border px-3 py-2 text-sm " +
                (view === "grid" ? "bg-[#223b33] text-white" : "")
              }
            >
              {text("grid")}
            </button>
            <button
              type='button'
              onClick={() => setView("book")}
              aria-pressed={view === "book"}
              className={
                "rounded border px-3 py-2 text-sm " +
                (view === "book" ? "bg-[#223b33] text-white" : "")
              }
            >
              {text("book")}
            </button>
            <button
              type='button'
              onClick={() => setZoom((value) => !value)}
              className='rounded border px-3 py-2 text-sm'
              aria-pressed={zoom}
            >
              {zoom ? "−" : "+"} {text("zoom")}
            </button>
            <button
              type='button'
              onClick={() => document.documentElement.requestFullscreen?.()}
              className='rounded border px-3 py-2 text-sm'
            >
              {text("fullscreen")}
            </button>
            <a
              className='rounded bg-[#223b33] px-3 py-2 text-sm text-white'
              href={
                "/api/v1/catalogue/export-pdf" +
                (category ? "?category=" + encodeURIComponent(category) : "")
              }
            >
              {text("pdf")}
            </a>
            {Object.keys(staffPrices).length > 0 && (
              <button
                type='button'
                onClick={downloadStaffPdf}
                disabled={downloadingStaffPdf}
                className='rounded border border-[#223b33] px-3 py-2 text-sm disabled:opacity-50'
              >
                {text("staffPdf")}
              </button>
            )}
            <a
              className='rounded border px-3 py-2 text-sm'
              href={
                "/api/v1/catalogue/qr.svg?target=" +
                (category
                  ? "category&category=" + encodeURIComponent(category)
                  : "catalogue") +
                "&download=true"
              }
            >
              {text("qr")}
            </a>
          </div>
        </div>
        {mobileOptionsOpen ? (
          <div className='mb-5 grid gap-3 rounded-xl border border-[#d8d0c3] bg-white p-4 sm:hidden'>
            <CatalogueSelect
              name='category-mobile'
              label={text("category")}
              initialValue={category}
              options={[
                { value: "", label: text("allCategories") },
                ...result.categories
                  .filter((item) => item.family === item.slug)
                  .map((item) => ({ value: item.slug, label: item.name })),
              ]}
              onChange={(value) => {
                const next = new URLSearchParams();
                if (value) next.set("category", value);
                if (search) next.set("search", search);
                router.push("/catalogue/book" + (next.size ? "?" + next : ""));
              }}
            />
            <form action='/catalogue/book' className='flex min-w-0 gap-2'>
              {category && (
                <input type='hidden' name='category' value={category} />
              )}
              <label className='sr-only' htmlFor='book-sku-search-mobile'>
                {text("searchTitleSku")}
              </label>
              <input
                id='book-sku-search-mobile'
                name='search'
                defaultValue={search}
                placeholder={text("searchTitleSku")}
                className='min-w-0 flex-1 rounded border border-[#c7c0b3] bg-white px-3 py-2 text-sm'
              />
              <button className='rounded bg-[#223b33] px-3 py-2 text-sm text-white'>
                {text("search")}
              </button>
            </form>
            <div className='grid grid-cols-2 gap-2'>
              <button
                type='button'
                onClick={() => setView("grid")}
                aria-pressed={view === "grid"}
                className={
                  "rounded border px-3 py-2 text-sm " +
                  (view === "grid" ? "bg-[#223b33] text-white" : "")
                }
              >
                {text("grid")}
              </button>
              <button
                type='button'
                onClick={() => setView("book")}
                aria-pressed={view === "book"}
                className={
                  "rounded border px-3 py-2 text-sm " +
                  (view === "book" ? "bg-[#223b33] text-white" : "")
                }
              >
                {text("book")}
              </button>
              <button
                type='button'
                onClick={() => setZoom((value) => !value)}
                aria-pressed={zoom}
                className='rounded border px-3 py-2 text-sm'
              >
                {zoom ? "−" : "+"} {text("zoom")}
              </button>
              <button
                type='button'
                onClick={() => document.documentElement.requestFullscreen?.()}
                className='rounded border px-3 py-2 text-sm'
              >
                {text("fullscreen")}
              </button>
              <a
                className='rounded bg-[#223b33] px-3 py-2 text-center text-sm text-white'
                href={
                  "/api/v1/catalogue/export-pdf" +
                  (category
                    ? "?category=" + encodeURIComponent(category)
                    : "")
                }
              >
                {text("pdf")}
              </a>
              {Object.keys(staffPrices).length > 0 && (
                <button
                  type='button'
                  onClick={downloadStaffPdf}
                  disabled={downloadingStaffPdf}
                  className='rounded border border-[#223b33] px-3 py-2 text-sm disabled:opacity-50'
                >
                  {text("staffPdf")}
                </button>
              )}
              <a
                className='rounded border px-3 py-2 text-center text-sm'
                href={
                  "/api/v1/catalogue/qr.svg?target=" +
                  (category
                    ? "category&category=" + encodeURIComponent(category)
                    : "catalogue") +
                  "&download=true"
                }
              >
                {text("qr")}
              </a>
            </div>
          </div>
        ) : null}
        <div className='mb-5 hidden min-w-0 flex-col gap-3 sm:flex sm:flex-row sm:items-end sm:justify-between'>
          <CatalogueSelect
            name='category-desktop'
            label={text("category")}
            initialValue={category}
            className='min-w-0 flex-1'
            options={[
              {
                value: "",
                label: text("allCategories"),
              },
              ...result.categories
                .filter((item) => item.family === item.slug)
                .map((item) => ({ value: item.slug, label: item.name })),
            ]}
            onChange={(value) => {
              const next = new URLSearchParams();
              if (value) next.set("category", value);
              if (search) next.set("search", search);
              router.push("/catalogue/book" + (next.size ? "?" + next : ""));
            }}
          />
          <form
            action='/catalogue/book'
            className='flex w-full shrink-0 gap-2 sm:w-[320px]'
          >
            {category && (
              <input type='hidden' name='category' value={category} />
            )}
            <label className='sr-only' htmlFor='book-sku-search'>
              {text("searchTitleSku")}
            </label>
            <input
              id='book-sku-search'
              name='search'
              defaultValue={search}
              placeholder={text("searchTitleSku")}
              className='min-w-0 flex-1 rounded border border-[#c7c0b3] bg-white px-3 py-2 text-sm'
            />
            <button className='rounded bg-[#223b33] px-3 py-2 text-sm text-white'>
              {text("search")}
            </button>
          </form>
        </div>
        {view === "grid" ? (
          <BookGrid
            result={result}
            staffPrices={staffPrices}
            language={language}
          />
        ) : editorialPages.length ? (
          <>
            {staticPages ? (
              <div className='mx-auto w-full max-w-[620px]'>
                {page === 0 ? (
                  <button
                    type='button'
                    onClick={openCatalogue}
                    className='mx-auto block w-full text-left'
                    aria-label={text("openBookView")}
                  >
                    {renderCover()}
                  </button>
                ) : page === lastPage ? (
                  renderBack()
                ) : (
                  <section
                    className='min-w-0 rounded-xl border border-[#d8d0c3] bg-[#faf8f3] p-3 shadow-xl sm:p-6'
                    aria-label={`${text("page")} ${page}`}
                  >
                    {renderPage(page)}
                  </section>
                )}
              </div>
            ) : (
              <div
                className={
                  "mx-auto w-full overflow-x-auto " +
                  (compact ? "" : zoom ? "max-w-[1320px]" : "max-w-[1120px]")
                }
                style={compact ? { maxWidth: pageWidth } : undefined}
              >
                <HTMLFlipBook
                  key={`${pageWidth}:${pageHeight}`}
                  ref={flipRef}
                  className='mx-auto'
                  style={{ marginInline: "auto" }}
                  startPage={page}
                  size='fixed'
                  width={pageWidth}
                  height={pageHeight}
                  minWidth={240}
                  maxWidth={660}
                  minHeight={700}
                  maxHeight={900}
                  drawShadow
                  flippingTime={650}
                  usePortrait
                  startZIndex={0}
                  autoSize
                  maxShadowOpacity={0.35}
                  showCover
                  mobileScrollSupport
                  clickEventForward
                  useMouseEvents
                  swipeDistance={30}
                  showPageCorners
                  disableFlipByClick
                  onFlip={(event: { data: number }) => setPage(event.data)}
                >
                  <BookPage>
                    <button
                      type='button'
                      onClick={(event) => {
                        event.stopPropagation();
                        openCatalogue();
                      }}
                      className='h-full w-full text-left'
                      aria-label={text("openBookView")}
                    >
                      {renderCover()}
                    </button>
                  </BookPage>
                  {Array.from({ length: contentPageCount }, (_, index) => (
                    <BookPage key={index + 1}>{renderPage(index + 1)}</BookPage>
                  ))}
                  <BookPage>{renderBack()}</BookPage>
                </HTMLFlipBook>
              </div>
            )}
            <nav
              className='mt-6 flex items-center justify-center gap-5'
              aria-label={text("pages")}
            >
              <button
                type='button'
                className='rounded border px-4 py-2 disabled:opacity-40'
                onClick={() =>
                  staticPages
                    ? changePage(page - 1)
                    : flipRef.current?.pageFlip().flipPrev()
                }
                disabled={page === 0}
              >
                {text("previous")}
              </button>
              <span aria-live='polite'>
                {page === 0
                  ? text("cover")
                  : page === lastPage
                    ? text("backCover")
                    : !compact &&
                        page === lastVisiblePage &&
                        contentPageCount % 2 === 1
                      ? `${page} / ${contentPageCount} · ${text("backCover")}`
                      : `${page}${!compact && page + 1 <= contentPageCount ? `–${page + 1}` : ""} / ${contentPageCount}`}
              </span>
              <button
                type='button'
                className='rounded border px-4 py-2 disabled:opacity-40'
                onClick={() =>
                  staticPages
                    ? changePage(page + 1)
                    : flipRef.current?.pageFlip().flipNext()
                }
                disabled={page >= lastVisiblePage}
              >
                {text("next")}
              </button>
            </nav>
            <nav
              aria-label={text("thumbnails")}
              className='mt-6 flex gap-2 overflow-x-auto pb-3'
            >
              {Array.from({ length: pageCount }, (_, index) => (
                <button
                  type='button'
                  key={index}
                  onClick={() => changePage(index)}
                  aria-label={
                    index === 0
                      ? text("cover")
                      : index === lastPage
                        ? text("backCover")
                        : `${text("page")} ${index}`
                  }
                  aria-current={page === index ? "page" : undefined}
                  className={
                    "h-20 w-20 shrink-0 overflow-hidden rounded border-2 bg-white p-2 text-left text-xs " +
                    (page === index ? "border-[#223b33]" : "border-transparent")
                  }
                >
                  <span className='block font-semibold'>
                    {index === 0
                      ? text("cover")
                      : index === lastPage
                        ? text("backCover")
                        : index}
                  </span>
                  <span className='line-clamp-2'>
                    {index === 0
                      ? "GBL JUTE"
                      : index === lastPage
                        ? template.backTitle
                        : pageLabel(editorialPages[index - 1])}
                  </span>
                </button>
              ))}
            </nav>
          </>
        ) : (
          <div className='rounded bg-white p-16 text-center'>
            {text("noPublishedProducts")}
          </div>
        )}
        {!editorial && result.page * result.limit < result.total && (
          <p className='mt-6 text-center text-sm'>
            {text("moreProductPages")}:{" "}
            <Link
              className='underline'
              href={
                "/catalogue/book?page=" +
                String(result.page + 1) +
                (category ? "&category=" + encodeURIComponent(category) : "") +
                (search ? "&search=" + encodeURIComponent(search) : "")
              }
            >
              {text("nextChapter")}
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
