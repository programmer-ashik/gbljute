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

const ITEMS_PER_PAGE = 1;
const BOOK_FONT_FAMILIES = {
  serif: 'Georgia, "Times New Roman", serif',
  sans: "Arial, Helvetica, sans-serif",
  mono: '"Courier New", Courier, monospace',
} as const;
const BOOK_PAGE_BACKGROUND = {
  backgroundColor: "#f4efe6",
  backgroundImage:
    "radial-gradient(circle at 20% 30%, rgba(255,255,255,.22), transparent 28%), radial-gradient(circle at 78% 72%, rgba(88,72,52,.08), transparent 32%), radial-gradient(rgba(82,66,48,.14) .55px, transparent .65px)",
  backgroundSize: "100% 100%, 100% 100%, 7px 7px",
};
const readerPageStyle = (backgroundImage: string, pageColor = "#f4efe6") => ({
  ...BOOK_PAGE_BACKGROUND,
  backgroundColor: pageColor,
  backgroundImage: backgroundImage
    ? `linear-gradient(color-mix(in srgb, ${pageColor} 18%, transparent), color-mix(in srgb, ${pageColor} 18%, transparent)), url("${backgroundImage}")`
    : BOOK_PAGE_BACKGROUND.backgroundImage,
  backgroundSize: backgroundImage
    ? "cover, cover"
    : BOOK_PAGE_BACKGROUND.backgroundSize,
  backgroundPosition: "center",
  backgroundRepeat: backgroundImage
    ? "no-repeat, no-repeat"
    : "repeat, repeat, repeat",
});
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
    reader: {
      collectionImage: string;
      overviewImage: string;
      backgroundImage: string;
      backgroundColor: string;
      pageColor: string;
      textColor: string;
      textSize: number;
      fontFamily: keyof typeof BOOK_FONT_FAMILIES;
      header: string;
      footer: string;
      overlays: {
        page: string;
        text: string;
        x: number;
        y: number;
        size: number;
        bold: boolean;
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
    _id: string;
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
const BookPage = forwardRef<
  HTMLDivElement,
  {
    children: React.ReactNode;
    className?: string;
    contentClassName?: string;
    textColor: string;
    textSize: number;
    fontFamily: keyof typeof BOOK_FONT_FAMILIES;
    backgroundImage: string;
    pageColor: string;
  }
>(function BookPage(
  {
    children,
    className = "book-reader-content-page",
    contentClassName = "p-4 sm:p-6",
    textColor,
    textSize,
    fontFamily,
    backgroundImage,
    pageColor,
  },
  ref,
) {
  return (
    <div
      ref={ref}
      className={`book-reader-page overflow-hidden border border-[#d8d0c3] shadow-xl ${className}`}
    >
      <div
        className={`h-full w-full ${contentClassName}`}
        style={
          {
            ...readerPageStyle(backgroundImage, pageColor),
            "--book-page-text": textColor,
            color: textColor,
            fontFamily: BOOK_FONT_FAMILIES[fontFamily],
            fontSize: `${textSize}px`,
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    </div>
  );
});

export default function BookReader({
  result,
  template,
  editorial,
  categoryOptions,
  category,
  search,
  language,
}: {
  result: CatalogueResult;
  template: CatalogueTemplate;
  editorial: EditorialData | null;
  categoryOptions: { slug: string; name: string; depth: number }[];
  category: string;
  search: string;
  language: Language;
}) {
  const router = useRouter();
  const text = (key: CatalogueCopyKey) => catalogueText(language, key);
  const [page, setPage] = useState(0);
  const [bookOpened, setBookOpened] = useState(false);
  const pageSoundRef = useRef<HTMLAudioElement | null>(null);
  console.log(result);
  const flipRef = useRef<{
    pageFlip: () => {
      flip: (page: number) => void;
      flipNext: () => void;
      flipPrev: () => void;
    };
  } | null>(null);
  const [zoom, setZoom] = useState(false);
  const [staffPrices, setStaffPrices] = useState<Record<string, StaffPrice>>(
    {},
  );
  const [downloadingStaffPdf, setDownloadingStaffPdf] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const [compact, setCompact] = useState(true);
  const [viewportWidth, setViewportWidth] = useState(390);
  const [viewportHeight, setViewportHeight] = useState(844);
  useEffect(() => {
    const audio = new Audio("/sounds/page-turn.wav");
    audio.preload = "auto";
    audio.volume = 0.35;
    pageSoundRef.current = audio;
    return () => {
      audio.pause();
      pageSoundRef.current = null;
    };
  }, []);
  const playPageSound = useCallback(() => {
    const audio = pageSoundRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1119px)");
    const update = () => {
      setCompact(media.matches);
      setViewportWidth(window.innerWidth);
      setViewportHeight(window.innerHeight);
    };
    update();
    media.addEventListener("change", update);
    window.addEventListener("resize", update);
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  const staticPages = compact || Boolean(reduceMotion);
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
    const products = editorial?.products?.length
      ? editorial.products
      : result.data;
    const productItems = (product: CatalogueProduct): BookItem[] =>
      product.variants?.length
        ? product.variants.map((variant) => ({ product, variant }))
        : [{ product }];
    if (!editorial)
      return Array.from(
        { length: Math.ceil(items.length / ITEMS_PER_PAGE) },
        (_, index) => ({
          kind: "products" as const,
          category: {
            _id: "",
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
          items: items.slice(index, index + ITEMS_PER_PAGE),
        }),
      );
    const pages: EditorialPage[] = [{ kind: "overview" }];
    const placed = new Set<string>();
    for (const cat of editorial.categories) {
      const matching = products.filter(
        (product) => (product.bookCategory ?? product.family ?? product.category) === cat.slug,
      );
      matching.forEach((product) => placed.add(product.id));
      const catItems = matching.flatMap(productItems);
      if (catItems.length) {
        pages.push({ kind: "hero", category: cat });
      }
      for (let index = 0; index < catItems.length; index += ITEMS_PER_PAGE)
        pages.push({
          kind: "products",
          category: cat,
          items: catItems.slice(index, index + ITEMS_PER_PAGE),
        });
    }
    const remaining = products
      .filter((product) => !placed.has(product.id))
      .flatMap(productItems);
    const collection = editorial.categories[0] ?? {
      _id: "",
      slug: "",
      name: catalogueText(language, "collection"),
      description: "",
      image: "",
      heroSection: {
        title: "",
        subtitle: "",
        description: "",
        imageUrl: "",
        enabled: false,
      },
    };
    for (let index = 0; index < remaining.length; index += ITEMS_PER_PAGE)
      pages.push({
        kind: "products",
        category: collection,
        items: remaining.slice(index, index + ITEMS_PER_PAGE),
      });
    return pages;
  }, [editorial, items, language, result.data]);
  const contentPageCount = editorialPages.length;
  const pageCount = contentPageCount + 2;
  const lastPage = pageCount - 1;
  const lastVisiblePage =
    staticPages || compact || contentPageCount % 2 === 0
      ? lastPage
      : contentPageCount;
  const pageHeight = Math.max(
    240,
    Math.min(
      900,
      compact
        ? Math.min(viewportHeight - 24, (viewportWidth - 24) * (297 / 210))
        : viewportHeight - 24,
    ),
  );
  const pageWidth = compact
    ? Math.max(180, Math.round(pageHeight * (210 / 297)))
    : zoom
      ? 600
      : 520;
  const iconButtonClass =
    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#223b33]/50 bg-[#fbf9f5]/90 text-[#223b33] shadow-sm transition hover:bg-[#223b33] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#223b33] sm:h-10 sm:w-10";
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
      if (staticPages) {
        playPageSound();
        setPage(target);
      } else flipRef.current?.pageFlip().flip(target);
    },
    [page, pageCount, playPageSound, staticPages],
  );
  const nextPage = useCallback(() => {
    if (staticPages) {
      changePage(page + 1);
      return;
    }

    if (page === 0) {
      setBookOpened(true);
      window.requestAnimationFrame(() => flipRef.current?.pageFlip().flip(1));
      return;
    }

    flipRef.current?.pageFlip().flipNext();
  }, [changePage, page, staticPages]);
  const previousPage = useCallback(() => {
    if (staticPages) {
      changePage(page - 1);
      return;
    }

    flipRef.current?.pageFlip().flipPrev();
  }, [changePage, page, staticPages]);
  const openCatalogue = nextPage;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") nextPage();
      if (event.key === "ArrowLeft") previousPage();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nextPage, previousPage]);

  const config = editorial?.config;
  const readerSettings = config?.reader ?? {
    collectionImage: "",
    overviewImage: "",
    backgroundImage: "",
    backgroundColor: "#fbf9f5",
    pageColor: "#f4efe6",
    textColor: "#000000",
    textSize: 12,
    fontFamily: "serif" as const,
    header: "",
    footer: "",
    overlays: [],
  };
  const decoratePage = (pageNumber: number, content: React.ReactNode) => {
    const current = editorialPages[pageNumber - 1];
    const pageKey =
      pageNumber === 0
        ? "cover"
        : pageNumber === lastPage
          ? "back"
          : current?.kind === "hero" || current?.kind === "products"
            ? `${current.kind}:${current.category.slug}`
            : "overview";
    return (
      <div className='relative h-full w-full'>
        {content}
        {readerSettings.header && (
          <div className='pointer-events-none absolute left-[6%] right-[6%] top-[2%] z-30 text-center text-xs font-semibold'>
            {readerSettings.header}
          </div>
        )}
        {readerSettings.footer && (
          <div className='pointer-events-none absolute bottom-[2%] left-[6%] right-[6%] z-30 text-center text-xs'>
            {readerSettings.footer}
          </div>
        )}
        {(readerSettings.overlays || [])
          .filter(
            (item) =>
              item.page === pageKey || item.page === `page:${pageNumber}`,
          )
          .map((item, index) => (
            <div
              key={index}
              className='pointer-events-none absolute z-30 max-w-[90%] whitespace-pre-wrap break-words'
              style={{
                left: `${item.x}%`,
                top: `${item.y}%`,
                fontSize: `${item.size}px`,
                fontWeight: item.bold ? 700 : 400,
                color: readerSettings.textColor,
              }}
            >
              {item.text}
            </div>
          ))}
      </div>
    );
  };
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
    <div className='relative h-full min-h-0 overflow-hidden rounded-xl bg-[#ca9342] text-white'>
      <div className='absolute inset-y-0 left-6 right-0 overflow-hidden rounded-xl sm:left-8'>
        {picture(config?.cover.heroImage, text("catalogueCover"))}
      </div>
      {(config?.cover.mainTitle || config?.cover.subtitle || config?.cover.footerBrand || config?.cover.footerEmail || config?.cover.footerAddress || config?.cover.yearLabel) && <div className='absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/80' />}
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-y-2 left-0 z-20 flex w-7 flex-col justify-evenly overflow-hidden sm:w-9'
      >
        {Array.from({ length: 24 }, (_, index) => (
          <span
            key={index}
            className={`h-3 w-5 shrink-0 rounded-full border-2 border-[#e6d5b3] bg-[#334155]/75 shadow-[1px_1px_2px_rgba(0,0,0,0.65)] ${
              index % 2 === 0 ? "ml-1" : "ml-0"
            }`}
          />
        ))}
      </div>
      {config?.cover.footerBrand && <header className='absolute left-9 right-5 top-5 z-30 text-[10px] font-bold tracking-[0.2em] text-white sm:left-11 sm:right-7 sm:top-7'>{config.cover.footerBrand}</header>}
      <div className='absolute bottom-20 left-9 right-5 z-30 sm:bottom-24 sm:left-11 sm:right-7'>
        {config?.cover.yearLabel && (
          <p className='mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/85'>
            {config.cover.yearLabel}
          </p>
        )}
        {(config?.cover.mainTitle ?? template.coverTitle) && <h2 className='max-w-[14ch] font-display text-4xl font-semibold leading-tight text-white sm:text-5xl'>
          {localizeCatalogueDefault(language, config?.cover.mainTitle ?? template.coverTitle)}
        </h2>}
        {(config?.cover.subtitle ?? template.coverSubtitle) && <p className='mt-3 max-w-[32ch] text-xs uppercase leading-relaxed tracking-[0.16em] text-white/90 sm:text-sm'>
          {localizeCatalogueDefault(language, config?.cover.subtitle ?? template.coverSubtitle)}
        </p>}
      </div>
      <footer className='absolute bottom-5 left-9 right-5 z-30 flex flex-wrap justify-between gap-x-3 gap-y-1 text-[9px] text-white/85 sm:bottom-7 sm:left-11 sm:right-7 sm:text-[10px]'>
        <span>{config?.cover.footerEmail}</span>
        <span>{config?.cover.footerAddress}</span>
      </footer>
    </div>
  );
  const renderBack = () => (
    <div className='flex h-full min-h-0 flex-col p-6 text-[#1e1e1e]'>
      <div className={`mt-6 overflow-hidden ${config?.contactPage.title || config?.contactPage.subtitle || config?.contactPage.email || config?.contactPage.phone || config?.contactPage.website || config?.contactPage.address || config?.contactPage.secondaryInfo ? 'h-1/3' : 'flex-1'}`}>
        {picture(config?.contactPage.bannerImage, text("closingImage"))}
      </div>
      <div className='mt-8'>
        {(config?.contactPage.title ?? template.backTitle) && <h2 className='font-display text-4xl text-[#6e563b]'>
          {localizeCatalogueDefault(language, config?.contactPage.title ?? template.backTitle)}
        </h2>}
        {(config?.contactPage.subtitle ?? template.backText) && <p className='mt-4 text-sm'>
          {localizeCatalogueDefault(language, config?.contactPage.subtitle ?? template.backText)}
        </p>}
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
      <div className='flex h-full min-h-0 flex-col p-3 cursor-pointer transition-shadow duration-300 ease-in-out hover:shadow-lg hover:shadow-amber-500/20'>
        {/* Header */}
        <div className='border-b pb-2 text-[10px] uppercase tracking-widest text-[#6e563b]'>
          GBL JUTE · {text("collection").toUpperCase()}
        </div>

        {/* Title */}
        <h2 className='my-3 font-display text-2xl'>{text("collections")}</h2>

        {/* Overview Content */}
        <div className='grid min-h-0 flex-1 grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)] gap-3'>
          {/* Main Image */}
          <div className='group min-h-0 overflow-hidden rounded-sm'>
            <div className='h-full w-full transition-transform duration-500 ease-out group-hover:scale-105'>
              {picture(
                readerSettings.overviewImage || editorial?.categories[0]?.image,
                blocks[0]?.titleRest || text("collections"),
              )}
            </div>
          </div>

          {/* Categories */}
          <div className='min-h-0 overflow-y-auto pr-1'>
            {editorial?.categories.map((category) => (
              <button
                key={category.slug}
                type='button'
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();

                  const index = editorialPages.findIndex(
                    (entry) =>
                      entry.kind === "hero" &&
                      entry.category.slug === category.slug,
                  );

                  if (index >= 0) {
                    changePage(index + 1);
                  }
                }}
                className='group flex w-full cursor-pointer items-center gap-2 border-b border-[#d8d0c3] py-1.5 text-left transition-all duration-300 ease-in-out first:pt-0 hover:bg-[#F4EFE6] hover:pl-2 hover:text-[#8B5E3C]'
              >
                {/* Category Thumbnail */}
                <span className='h-6 w-6 shrink-0 overflow-hidden rounded-full bg-[#dddddb] transition-transform duration-300 ease-out group-hover:scale-110'>
                  {picture(
                    category.image || category.heroSection.imageUrl,
                    category.name,
                  )}
                </span>

                {/* Category Name */}
                <span className='min-w-0'>
                  <span className='block font-display text-sm leading-tight transition-colors duration-300 group-hover:text-[#8B5E3C]'>
                    {category.name}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className='mt-3 border-t border-black/25 pt-2 text-[9px] leading-relaxed text-black'>
          <p className='font-semibold'>
            {config?.cover.footerBrand || "GBL JUTE"}
          </p>

          <p>
            {[config?.cover.footerAddress, config?.cover.footerEmail]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
    );
  };
  const renderHero = (cat: EditorialData["categories"][number]) => (
    <div className='flex h-full min-h-0 flex-col p-4'>
      {(cat.heroSection.title || cat.heroSection.subtitle || cat.heroSection.description) && <div className='py-4 sm:py-8'>
        {cat.heroSection.subtitle && <p className='text-xs font-bold uppercase tracking-widest text-[#1f8a4c]'>
          {cat.heroSection.subtitle}
        </p>}
        {cat.heroSection.title && <h2 className='mt-2 font-display text-4xl text-[#6e563b]'>
          {cat.heroSection.title}
        </h2>}
        {cat.heroSection.description && <p className='mt-4 text-sm leading-relaxed'>
          {cat.heroSection.description}
        </p>}
      </div>}
      <div className='min-h-0 flex-1'>
        {picture(cat.heroSection.imageUrl, cat.name)}
      </div>
    </div>
  );
  const renderPage = (pageNumber: number) => {
    const current = editorialPages[pageNumber - 1];
    if (current?.kind === "overview") return renderOverview();
    if (current?.kind === "hero") return renderHero(current.category);
    const pageItem =
      current?.kind === "products" ? current.items[0] : undefined;
    if (!pageItem) return null;
    const { product, variant } = pageItem;
    const price = variant && staffPrices[variant.sku];
    const images = [
      ...new Set(
        [
          ...(variant?.images || []),
          variant?.image,
          ...(product.images || []),
          product.image,
        ].filter((url): url is string => Boolean(url)),
      ),
    ].slice(0, 3);
    const productHref = variant?.sku
      ? "/catalogue/variants/" + encodeURIComponent(variant.sku)
      : "/products/" + encodeURIComponent(product.id);
    const dimensions = [variant?.widthCm, variant?.heightCm, variant?.depthCm]
      .filter((value) => value != null)
      .join(" × ");
    return (
      <article className='flex h-full min-h-0 flex-col text-[#1e1e1e]'>
        <div className='flex shrink-0 items-start justify-between border-b border-[#6e563b]/50 pb-2 text-[10px] uppercase tracking-[0.16em]'>
          <div>
            <span className='block font-display text-xl font-semibold tracking-normal sm:text-2xl'>
              GBL JUTE
            </span>
            <span className='block text-[8px]'>
              {text("naturalFiberSpain")}
            </span>
          </div>
          <span>
            {product.itemCode ||
              variant?.sku ||
              `${pageNumber} / ${contentPageCount}`}
          </span>
        </div>
        <div className='relative my-2 min-h-0 flex-1'>
          <div className='absolute left-0 top-2 z-10 max-w-[40%] text-[11px] uppercase leading-tight tracking-widest sm:text-base'>
            GBL JUTE
            <br />
            {text("collection")}
          </div>
          <Link
            href={productHref}
            aria-label={`${text("viewDetails")}: ${product.name}`}
            className='absolute inset-y-[5%] left-[15%] right-0 block overflow-hidden'
          >
            {images[0] ? (
              <CatalogImage
                src={images[0]}
                alt={product.name}
                fill
                sizes='(max-width: 640px) 70vw, 420px'
                className='object-contain'
              />
            ) : (
              picture(undefined, product.name)
            )}
          </Link>
          {product.customizable && (
            <div className='absolute right-2 top-0 z-10 max-w-[42%] border border-[#6e563b]/50 bg-[#fbf9f5]/95 px-2 py-2 text-center text-[9px] font-semibold uppercase tracking-wider sm:text-xs'>
              Customization
              <br />
              available
            </div>
          )}
          {[1, 2].map((slot) => {
            const detailImage = images[slot] || images[0];
            const isCrop = !images[slot];
            return (
              <div
                key={slot}
                className={`absolute z-10 w-[32%] ${slot === 1 ? "bottom-[11%] left-0 h-[32%]" : "bottom-[1%] right-[3%] h-[28%]"}`}
              >
                <Link
                  href={productHref}
                  aria-label={`${text("viewDetails")}: ${product.name} detail ${slot}`}
                  className='relative block h-full w-full overflow-hidden border-2 border-[#6e563b] shadow-md'
                >
                  {detailImage ? (
                    <CatalogImage
                      src={detailImage}
                      alt={`${product.name} ${isCrop ? "detail crop" : "detail"} ${slot}`}
                      fill
                      sizes='(max-width: 640px) 30vw, 160px'
                      className={
                        isCrop
                          ? `scale-150 object-cover ${slot === 1 ? "object-left" : "object-right"}`
                          : "object-cover"
                      }
                    />
                  ) : (
                    <span className='flex h-full items-center justify-center p-2 text-center text-[9px]'>
                      Detail photo unavailable
                    </span>
                  )}
                </Link>
                <span className='block text-[9px] uppercase tracking-wider'>
                  {isCrop ? "Detail crop" : "Detail"} {slot}/2
                </span>
              </div>
            );
          })}
        </div>
        <dl className='shrink-0 border-t border-[#6e563b]/50 text-[10px] uppercase leading-tight sm:text-xs'>
          <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 border-b border-[#6e563b]/40 py-1.5'>
            <dt className='min-w-0 break-words'>Product</dt>
            <dd className='min-w-0 break-words font-semibold'>
              {variant?.title || product.name}
            </dd>
          </div>
          <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 border-b border-[#6e563b]/40 py-1.5'>
            <dt className='min-w-0 break-words'>SKU</dt>
            <dd className='min-w-0 break-all'>
              {variant?.sku || product.itemCode || "—"}
            </dd>
          </div>
          {dimensions && (
            <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 border-b border-[#6e563b]/40 py-1.5'>
              <dt className='min-w-0 break-words'>{text("dimensions")}</dt>
              <dd className='min-w-0 break-words'>{dimensions} cm</dd>
            </div>
          )}
          {(variant?.size || variant?.color || product.materials) && (
            <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 border-b border-[#6e563b]/40 py-1.5'>
              <dt className='min-w-0 break-words'>{text("material")}</dt>
              <dd className='min-w-0 break-words'>
                {[product.materials, variant?.size, variant?.color]
                  .filter(Boolean)
                  .join(" · ")}
              </dd>
            </div>
          )}
          {price && (
            <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 py-1.5'>
              <dt className='min-w-0'>EUR</dt>
              <dd className='min-w-0 break-words'>
                {new Intl.NumberFormat(LOCALE_INTL[language], {
                  style: "currency",
                  currency: "EUR",
                }).format(price.price)}{" "}
                · {price.priceCode}
              </dd>
            </div>
          )}
        </dl>
        <div className='pt-2 text-right text-[8px] tracking-widest text-[#baa997]'>
          {pageNumber} / {contentPageCount} · GBL JUTE
        </div>
      </article>
    );
  };

  return (
    <div
      className='relative h-dvh min-h-0 overflow-hidden text-[#223b33]'
      style={{
        backgroundColor: readerSettings.backgroundColor,
        backgroundImage: readerSettings.backgroundImage
          ? `url("${readerSettings.backgroundImage}")`
          : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <style>{`
        .book-reader-page {
          position: relative;
          box-shadow: 0 12px 28px rgba(45, 32, 20, .28), inset 0 0 16px rgba(45, 32, 20, .11);
        }
        .book-reader-page::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(90deg, rgba(35, 27, 18, .12), transparent 7%, transparent 93%, rgba(35, 27, 18, .1));
        }
        .book-reader-content-page :is(h1, h2, h3, p, span, dt, dd, a) {
          color: var(--book-page-text) !important;
          font-family: inherit !important;
        }
        .book-reader-content-page p {
          font-size: inherit !important;
        }
      `}</style>
      <div className='relative h-full w-full'>
        <div className='pointer-events-none absolute inset-x-3 top-3 z-30 flex items-start justify-between gap-3'>
          <div className='pointer-events-auto flex gap-2'>
            <Link
              href='/catalogue'
              aria-label={text("catalogue")}
              title={text("catalogue")}
              className={iconButtonClass}
            >
              <svg
                viewBox='0 0 24 24'
                className='h-5 w-5'
                fill='none'
                aria-hidden='true'
              >
                <path
                  d='m14 5-7 7 7 7M8 12h12'
                  stroke='currentColor'
                  strokeWidth='1.8'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                />
              </svg>
            </Link>
            <button
              type='button'
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls='book-filters'
              aria-label={text(filtersOpen ? "closeOptions" : "options")}
              title={text(filtersOpen ? "closeOptions" : "options")}
              className={iconButtonClass}
            >
              <svg
                viewBox='0 0 24 24'
                className='h-5 w-5'
                fill='none'
                aria-hidden='true'
              >
                <path
                  d='M4 6h16M7 12h10m-7 6h4'
                  stroke='currentColor'
                  strokeWidth='1.7'
                  strokeLinecap='round'
                />
              </svg>
            </button>
          </div>
          <div className='pointer-events-auto flex flex-wrap justify-end gap-1 sm:gap-2'>
            <button
              type='button'
              onClick={() => setZoom((value) => !value)}
              aria-pressed={zoom}
              aria-label={`${zoom ? "−" : "+"} ${text("zoom")}`}
              title={`${zoom ? "−" : "+"} ${text("zoom")}`}
              className={iconButtonClass}
            >
              <svg
                viewBox='0 0 24 24'
                className='h-5 w-5'
                fill='none'
                aria-hidden='true'
              >
                <circle
                  cx='10.8'
                  cy='10.8'
                  r='6.3'
                  stroke='currentColor'
                  strokeWidth='1.7'
                />
                <path
                  d='m16 16 4.5 4.5M10.8 7.8v6m-3-3h6'
                  stroke='currentColor'
                  strokeWidth='1.7'
                  strokeLinecap='round'
                />
                {zoom && (
                  <path
                    d='M7.8 10.8h6'
                    stroke='currentColor'
                    strokeWidth='1.7'
                    strokeLinecap='round'
                  />
                )}
              </svg>
            </button>
            <button
              type='button'
              onClick={() => document.documentElement.requestFullscreen?.()}
              aria-label={text("fullscreen")}
              title={text("fullscreen")}
              className={iconButtonClass}
            >
              <svg
                viewBox='0 0 24 24'
                className='h-5 w-5'
                fill='none'
                aria-hidden='true'
              >
                <path
                  d='M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5'
                  stroke='currentColor'
                  strokeWidth='1.8'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                />
              </svg>
            </button>
            <a
              aria-label={text("pdf")}
              title={text("pdf")}
              className={iconButtonClass}
              href={
                "/api/v1/catalogue/export-pdf" +
                (category ? "?category=" + encodeURIComponent(category) : "")
              }
            >
              <svg
                viewBox='0 0 24 24'
                className='h-5 w-5'
                fill='none'
                aria-hidden='true'
              >
                <path
                  d='M6 3h8l4 4v14H6z'
                  stroke='currentColor'
                  strokeWidth='1.7'
                  strokeLinejoin='round'
                />
                <path
                  d='M14 3v5h5M8 15h8M8 18h6'
                  stroke='currentColor'
                  strokeWidth='1.5'
                  strokeLinecap='round'
                />
                <text
                  x='8'
                  y='13'
                  fontSize='5'
                  fontWeight='700'
                  fill='currentColor'
                >
                  PDF
                </text>
              </svg>
            </a>
            {Object.keys(staffPrices).length > 0 && (
              <button
                type='button'
                onClick={downloadStaffPdf}
                disabled={downloadingStaffPdf}
                aria-label={text("staffPdf")}
                title={text("staffPdf")}
                className={`${iconButtonClass} disabled:opacity-50`}
              >
                <svg
                  viewBox='0 0 24 24'
                  className='h-5 w-5'
                  fill='none'
                  aria-hidden='true'
                >
                  <path
                    d='M6 3h8l4 4v14H6z'
                    stroke='currentColor'
                    strokeWidth='1.7'
                    strokeLinejoin='round'
                  />
                  <path
                    d='M14 3v5h5M8 15h8M8 18h6'
                    stroke='currentColor'
                    strokeWidth='1.5'
                    strokeLinecap='round'
                  />
                  <text
                    x='8'
                    y='13'
                    fontSize='5'
                    fontWeight='700'
                    fill='currentColor'
                  >
                    PDF
                  </text>
                </svg>
              </button>
            )}
            <a
              aria-label={text("qr")}
              title={text("qr")}
              className={iconButtonClass}
              href={
                "/api/v1/catalogue/qr.svg?target=" +
                (category
                  ? "category&category=" + encodeURIComponent(category)
                  : "catalogue") +
                "&download=true"
              }
            >
              <svg
                viewBox='0 0 24 24'
                className='h-5 w-5'
                fill='currentColor'
                aria-hidden='true'
              >
                <path d='M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm8-2h3v3h-3zm5 0h3v3h-3zm-5 5h3v3h-3zm5-1h3v4h-3z' />
              </svg>
            </a>
          </div>
        </div>
        <div
          id='book-filters'
          hidden={!filtersOpen}
          className='absolute left-3 top-16 z-40 grid w-[min(24rem,calc(100vw-1.5rem))] gap-3 rounded-xl border border-[#d8d0c3] bg-[#fbf9f5] p-4 shadow-xl'
        >
          <CatalogueSelect
            name='book-category'
            label={text("category")}
            initialValue={category}
            options={[
              { value: "", label: text("allCategories") },
              ...categoryOptions
                .filter((item) => item.depth === 0)
                .map((item) => ({
                  value: item.slug,
                  label: item.name,
                })),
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
        <div className=' absolute inset-0 flex items-center justify-center overflow-hidden'>
          {editorialPages.length ? (
            <div className='relative flex h-full w-full items-center justify-center'>
              {staticPages ? (
                <div
                  className='relative mx-auto max-w-[620px]'
                  style={
                    {
                      width: pageWidth,
                      height: pageHeight,
                      ...readerPageStyle(
                        readerSettings.collectionImage,
                        readerSettings.pageColor,
                      ),
                      color: readerSettings.textColor,
                      "--book-page-text": readerSettings.textColor,
                      fontFamily: BOOK_FONT_FAMILIES[readerSettings.fontFamily],
                      fontSize: `${readerSettings.textSize}px`,
                    } as React.CSSProperties
                  }
                >
                  {page === 0 ? (
                    <button
                      type='button'
                      onClick={openCatalogue}
                      className='mx-auto block h-full w-full text-left'
                      aria-label={text("openBookView")}
                    >
                      {decoratePage(0, renderCover())}
                    </button>
                  ) : page === lastPage ? (
                    decoratePage(lastPage, renderBack())
                  ) : (
                    <section
                      className='book-reader-page book-reader-content-page h-full min-w-0 overflow-hidden rounded-xl border border-[#d8d0c3] p-3 sm:p-6'
                      aria-label={`${text("page")} ${page}`}
                    >
                      {decoratePage(page, renderPage(page))}
                    </section>
                  )}
                  <div className='absolute inset-x-0 bottom-0 z-20 flex justify-between p-2'>
                    <button
                      type='button'
                      onClick={previousPage}
                      disabled={page === 0}
                      aria-label={text("previous")}
                      className='rounded-bl-xl border border-[#6e563b]/40 bg-[#fbf9f5]/85 px-4 py-2 text-sm shadow transition hover:bg-[#e8dac4] disabled:invisible'
                    >
                      ↶
                    </button>
                    <button
                      type='button'
                      onClick={nextPage}
                      disabled={page === lastPage}
                      aria-label={text("next")}
                      className='rounded-br-xl border border-[#6e563b]/40 bg-[#fbf9f5]/85 px-4 py-2 text-sm shadow transition hover:bg-[#e8dac4] disabled:invisible'
                    >
                      ↷
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={
                    "mx-auto flex min-h-0 w-full flex-1 items-center justify-center overflow-x-auto " +
                    (compact ? "" : zoom ? "max-w-[1320px]" : "max-w-[1120px]")
                  }
                  style={{
                    height: pageHeight,
                    maxWidth: compact ? pageWidth : undefined,
                  }}
                >
                  <div
                    className='relative shrink-0 transition-transform duration-[650ms] ease-out'
                    style={{
                      width: pageWidth * (compact ? 1 : 2),
                      height: pageHeight,
                      transform:
                        !compact && !bookOpened
                          ? `translateX(-${pageWidth / 2}px)`
                          : "translateX(0)",
                    }}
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
                      minWidth={Math.min(240, pageWidth)}
                      maxWidth={660}
                      minHeight={pageHeight}
                      maxHeight={pageHeight}
                      drawShadow
                      flippingTime={650}
                      usePortrait
                      startZIndex={0}
                      autoSize
                      maxShadowOpacity={0.35}
                      showCover
                      mobileScrollSupport={false}
                      clickEventForward={false}
                      useMouseEvents
                      swipeDistance={30}
                      showPageCorners
                      disableFlipByClick={false}
                      onFlip={(event: { data: number }) => {
                        if (event.data !== page) playPageSound();
                        setPage(event.data);
                        setBookOpened(event.data > 0);
                      }}
                    >
                      <BookPage
                        className='rounded-xl'
                        contentClassName='p-0'
                        textColor={readerSettings.textColor}
                        textSize={readerSettings.textSize}
                        fontFamily={readerSettings.fontFamily}
                        backgroundImage={readerSettings.collectionImage}
                        pageColor={readerSettings.pageColor}
                      >
                        <button
                          type='button'
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={(event) => {
                            event.stopPropagation();
                            openCatalogue();
                          }}
                          className='h-full w-full text-left'
                          aria-label={text("openBookView")}
                        >
                          {decoratePage(0, renderCover())}
                        </button>
                      </BookPage>
                      {Array.from({ length: contentPageCount }, (_, index) => (
                        <BookPage
                          key={index + 1}
                          textColor={readerSettings.textColor}
                          textSize={readerSettings.textSize}
                          fontFamily={readerSettings.fontFamily}
                          backgroundImage={readerSettings.collectionImage}
                          pageColor={readerSettings.pageColor}
                        >
                          {decoratePage(index + 1, renderPage(index + 1))}
                        </BookPage>
                      ))}
                      <BookPage
                        textColor={readerSettings.textColor}
                        textSize={readerSettings.textSize}
                        fontFamily={readerSettings.fontFamily}
                        backgroundImage={readerSettings.collectionImage}
                        pageColor={readerSettings.pageColor}
                      >
                        {decoratePage(lastPage, renderBack())}
                      </BookPage>
                    </HTMLFlipBook>
                    {page === 0 && (
                      <button
                        type='button'
                        onClick={nextPage}
                        aria-label={text("openBookView")}
                        className='absolute bottom-0 right-0 z-30 h-12 w-12 rounded-tl-2xl bg-[#c9b99c]/70 text-xl shadow-lg transition-transform hover:scale-110 hover:bg-[#ae9877]'
                      >
                        ↷
                      </button>
                    )}
                  </div>
                </div>
              )}
              <nav
                className='pointer-events-none absolute inset-y-0 left-0 right-0 z-20 flex items-center justify-between px-2 sm:px-4'
                aria-label={text("pages")}
              >
                <button
                  type='button'
                  className='pointer-events-auto rounded-full border border-[#223b33]/30 bg-[#fbf9f5]/90 px-3 py-3 shadow-lg transition hover:bg-white disabled:opacity-40 sm:px-4'
                  aria-label={text("previous")}
                  onClick={previousPage}
                  disabled={page === 0}
                >
                  <span aria-hidden='true'>←</span>
                </button>
                <span className='sr-only' aria-live='polite'>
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
                  className='pointer-events-auto rounded-full border border-[#223b33]/30 bg-[#fbf9f5]/90 px-3 py-3 shadow-lg transition hover:bg-white disabled:opacity-40 sm:px-4'
                  aria-label={text("next")}
                  onClick={nextPage}
                  disabled={page >= lastVisiblePage}
                >
                  <span aria-hidden='true'>→</span>
                </button>
              </nav>
            </div>
          ) : (
            <div className='rounded bg-white p-16 text-center'>
              {text("noPublishedProducts")}
            </div>
          )}
        </div>
        {!editorial && result.page * result.limit < result.total && (
          <p className='absolute bottom-3 right-3 z-30 rounded-lg bg-[#fbf9f5]/90 p-2 text-sm shadow'>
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
    </div>
  );
}
