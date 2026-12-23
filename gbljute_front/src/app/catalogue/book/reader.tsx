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
import { toast } from "react-toastify";
import { t } from "@/i18n/dictionary";
import { addQuoteItem, useAppDispatch, useAppSelector } from "@/store";
import {
  useGetAppSettingsQuery,
  useLazyGetProductByIdQuery,
} from "@/services/api";
import { showQuotation } from "@/utils/commerce";
import { productImageSrc } from "@/utils/product";
import { getProductTitle } from "@/utils/productDisplay";
import { needsVariantChoice, onlyQuoteVariant, quoteDraftFromProduct, quoteVariantOf } from "@/utils/quoteDraft";
import type {
  CatalogueProduct,
  CatalogueResult,
  CatalogueTemplate,
} from "@/lib/familyCatalogue";

const PRODUCTS_PER_PAGE_OPTIONS = [1, 2, 4] as const;
const STAFF_PRICE_BATCH = 80;
/** Variant titles end with their size ("… / D:72x108x2"). The size already has
    its own Dimensions row, so the book shows the title without it. */
const withoutSizeSuffix = (title: string) =>
  title.replace(/\s*\/\s*D:\s*[\d.,]+(?:\s*[x×]\s*[\d.,]+)*\s*(?:cm)?\s*$/i, "");
/* Reader layout. Pages keep the A4 ratio and never sit under the controls. */
const A4_RATIO = 210 / 297;
const TOOLBAR_SPACE = 64; // top icon bar (12px inset + 40px buttons) plus a gap
const BOTTOM_SPACE_COMPACT = 60; // bottom bar with arrows and page number
const BOTTOM_SPACE_WIDE = 36; // page-number pill under the spread
const SIDE_SPACE_WIDE = 72; // side arrows beside the spread
const ZOOM_SCALE = 1.6;
const RENDER_WINDOW = 3; // flip book renders full content this many pages around the current one
const SWIPE_MIN_DISTANCE = 50;
type ProductsPerPage = (typeof PRODUCTS_PER_PAGE_OPTIONS)[number];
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
      productsPerPage?: ProductsPerPage;
      groupVariants?: boolean;
      /** Admin switch: show the "Add to quotation" (BOQ) button on product pages. */
      showAddToQuote?: boolean;
      /** Logo shown at the top left of product pages, in place of the brand name. */
      logoImage?: string;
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
/** One entry on a product page. `variants` is set when variants are grouped. */
type BookItem = {
  product: CatalogueProduct;
  variant?: Variant;
  variants?: Variant[];
};
const toBookItems = (
  product: CatalogueProduct,
  groupVariants: boolean,
): BookItem[] => {
  const variants = product.variants ?? [];
  if (!variants.length) return [{ product }];
  if (groupVariants && variants.length > 1)
    return [{ product, variant: variants[0], variants }];
  return variants.map((variant) => ({ product, variant }));
};
const chunk = <T,>(list: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, index) =>
    list.slice(index * size, (index + 1) * size),
  );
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
    /** Page is not on screen: its links and buttons leave the tab order and
        screen readers skip it. */
    hiddenPage?: boolean;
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
    hiddenPage = false,
  },
  ref,
) {
  return (
    <div
      ref={ref}
      className={`book-reader-page overflow-hidden border border-[#d8d0c3] shadow-xl ${className}`}
    >
      <div
        inert={hiddenPage}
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
  initialPage = 0,
}: {
  result: CatalogueResult;
  template: CatalogueTemplate;
  editorial: EditorialData | null;
  categoryOptions: { slug: string; name: string; depth: number }[];
  category: string;
  search: string;
  language: Language;
  initialPage?: number;
}) {
  const router = useRouter();
  const text = (key: CatalogueCopyKey) => catalogueText(language, key);
  const dictionary = t(language);
  const dispatch = useAppDispatch();
  const quoteItems = useAppSelector((state) => state.quote.items);
  const { data: appSettings } = useGetAppSettingsQuery();
  const [fetchProduct] = useLazyGetProductByIdQuery();
  const [addingQuoteId, setAddingQuoteId] = useState<string | null>(null);
  const [page, setPage] = useState(Math.max(0, Math.floor(initialPage)));
  const [bookOpened, setBookOpened] = useState(initialPage > 0);
  const [soundOn, setSoundOn] = useState(true);
  const pageSoundRef = useRef<HTMLAudioElement | null>(null);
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
  // The screen size is unknown on the server, so the book waits for the first
  // measurement instead of rendering the mobile layout and then jumping.
  const [measured, setMeasured] = useState(false);
  // Page the flip book is heading to, so its content is ready during the flip.
  const [renderAround, setRenderAround] = useState(page);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  useEffect(() => {
    const audio = new Audio("/sounds/page-turn.wav");
    audio.preload = "auto";
    audio.volume = 0.35;
    pageSoundRef.current = audio;
    if (window.localStorage.getItem("book-page-sound") === "off")
      setSoundOn(false);
    return () => {
      audio.pause();
      pageSoundRef.current = null;
    };
  }, []);
  const playPageSound = useCallback(() => {
    const audio = pageSoundRef.current;
    if (!audio || !soundOn) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  }, [soundOn]);
  const toggleSound = () =>
    setSoundOn((on) => {
      window.localStorage.setItem("book-page-sound", on ? "off" : "on");
      return !on;
    });
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1119px)");
    const update = () => {
      setCompact(media.matches);
      setViewportWidth(window.innerWidth);
      setViewportHeight(window.innerHeight);
      setMeasured(true);
    };
    // Resizing rebuilds the flip book, so wait until the resize settles.
    let timer = 0;
    const scheduleUpdate = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(update, 150);
    };
    update();
    media.addEventListener("change", update);
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.clearTimeout(timer);
      media.removeEventListener("change", update);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);
  const staticPages = compact || Boolean(reduceMotion);
  const configuredPerPage = editorial?.config.reader.productsPerPage;
  const productsPerPage: ProductsPerPage =
    PRODUCTS_PER_PAGE_OPTIONS.find((value) => value === configuredPerPage) ??
    1;
  const groupVariants = Boolean(editorial?.config.reader.groupVariants);
  const items = useMemo<BookItem[]>(
    () =>
      result.data.flatMap((product) => toBookItems(product, groupVariants)),
    [result.data, groupVariants],
  );
  const editorialPages = useMemo<EditorialPage[]>(() => {
    // The editorial endpoint filters by category but not by search, so a
    // search uses the search results, keeping each product's book category.
    const bookCategoryById = new Map(
      (editorial?.products ?? []).map((product) => [
        product.id,
        product.bookCategory,
      ]),
    );
    const products = search
      ? result.data.map((product) => ({
          ...product,
          bookCategory: bookCategoryById.get(product.id) ?? product.bookCategory,
        }))
      : editorial?.products?.length
        ? editorial.products
        : result.data;
    const productItems = (product: CatalogueProduct) =>
      toBookItems(product, groupVariants);
    if (!editorial)
      return chunk(items, productsPerPage).map((pageItems) => ({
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
          items: pageItems,
        }));
    // A filtered book opens straight at the matching products.
    const pages: EditorialPage[] =
      search || category ? [] : [{ kind: "overview" }];
    const placed = new Set<string>();
    for (const cat of editorial.categories) {
      const matching = products.filter(
        (product) => (product.bookCategory ?? product.family ?? product.category) === cat.slug,
      );
      matching.forEach((product) => placed.add(product.id));
      const catItems = matching.flatMap(productItems);
      if (catItems.length && cat.heroSection.enabled) {
        pages.push({ kind: "hero", category: cat });
      }
      for (const pageItems of chunk(catItems, productsPerPage))
        pages.push({ kind: "products", category: cat, items: pageItems });
    }
    const remaining = products
      .filter((product) => !placed.has(product.id))
      .flatMap(productItems);
    // Products that match no book category get their own section instead of
    // being shown under the first category's name.
    const collection = {
      _id: "",
      slug: "",
      name: catalogueText(language, "moreProducts"),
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
    for (const pageItems of chunk(remaining, productsPerPage))
      pages.push({ kind: "products", category: collection, items: pageItems });
    return pages;
  }, [
    category,
    editorial,
    groupVariants,
    items,
    language,
    productsPerPage,
    result.data,
    search,
  ]);
  const contentPageCount = editorialPages.length;
  const pageCount = contentPageCount + 2;
  const lastPage = pageCount - 1;
  const lastVisiblePage =
    staticPages || compact || contentPageCount % 2 === 0
      ? lastPage
      : contentPageCount;
  useEffect(() => {
    if (page > lastPage) setPage(lastPage);
  }, [page, lastPage]);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (page > 0) url.searchParams.set("p", String(page));
    else url.searchParams.delete("p");
    if (url.href !== window.location.href)
      window.history.replaceState(window.history.state, "", url);
  }, [page]);
  // Fit one page (compact) or a two-page spread (wide) between the controls,
  // keeping the A4 ratio. Zoom enlarges the page and the area becomes scrollable.
  const bottomSpace = compact ? BOTTOM_SPACE_COMPACT : BOTTOM_SPACE_WIDE;
  const availableHeight = viewportHeight - TOOLBAR_SPACE - bottomSpace;
  const availableWidth = compact
    ? viewportWidth - 24
    : (viewportWidth - SIDE_SPACE_WIDE * 2) / 2;
  const fitHeight = Math.max(
    240,
    Math.min(900, availableHeight, availableWidth / A4_RATIO),
  );
  // Rounded to 8px so small resizes don't rebuild the flip book.
  const pageHeight =
    Math.round(((zoom ? ZOOM_SCALE : 1) * fitHeight) / 8) * 8;
  const pageWidth = Math.round(pageHeight * A4_RATIO);
  // Flip book spreads: the cover alone, then pages (1,2), (3,4)… and the back
  // cover alone when it falls on a left page. Only these pages are reachable
  // by keyboard and screen readers.
  const spreadStart = page === 0 ? 0 : page % 2 === 1 ? page : page - 1;
  // The flip book reports a spread by its left page. An even page (from the
  // URL, or left over from the one-page layout) is a right page, so move to
  // its spread's left page to keep the label and arrows correct.
  useEffect(() => {
    if (!staticPages && page > 0 && page % 2 === 0) setPage(page - 1);
  }, [page, staticPages]);
  const isFlipPageVisible = (pageNumber: number) =>
    page === 0
      ? pageNumber === 0
      : pageNumber === spreadStart || pageNumber === spreadStart + 1;
  const pageLabel =
    page === 0
      ? text("cover")
      : page === lastPage
        ? text("backCover")
        : !staticPages &&
            page === lastVisiblePage &&
            contentPageCount % 2 === 1
          ? `${page} / ${contentPageCount} · ${text("backCover")}`
          : `${page}${!staticPages && page + 1 <= contentPageCount ? `–${page + 1}` : ""} / ${contentPageCount}`;
  const iconButtonClass =
    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#223b33]/50 bg-[#fbf9f5]/90 text-[#223b33] shadow-sm transition hover:bg-[#223b33] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#223b33] sm:h-10 sm:w-10";
  // SKUs of every product actually shown in the book (editorial products
  // included), joined into a stable string so the effect only reruns on change.
  const skus = [
    ...new Set(
      editorialPages
        .flatMap((entry) => (entry.kind === "products" ? entry.items : []))
        .flatMap((item) => item.variants ?? (item.variant ? [item.variant] : []))
        .map((variant) => variant.sku)
        .filter((sku): sku is string => Boolean(sku)),
    ),
  ].join(",");

  useEffect(() => {
    const token = getAccessToken();
    if (!token || !skus) return;
    const controller = new AbortController();
    // Small batches keep each request URL well under server limits.
    const batches = chunk(skus.split(","), STAFF_PRICE_BATCH);
    Promise.all(
      batches.map((batch) =>
        fetch(
          "/api/v1/catalogue/staff/prices?skus=" +
            encodeURIComponent(batch.join(",")),
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
            signal: controller.signal,
          },
        )
          .then((response) =>
            response.ok
              ? (response.json() as Promise<{ data: StaffPrice[] }>)
              : null,
          )
          .catch(() => null),
      ),
    ).then((payloads) => {
      if (controller.signal.aborted) return;
      const rows = payloads.flatMap((payload) => payload?.data ?? []);
      setStaffPrices(Object.fromEntries(rows.map((row) => [row.sku, row])));
    });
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
        return;
      }
      // Render the target's content first, then flip on the next frame.
      setRenderAround(target);
      window.requestAnimationFrame(() =>
        flipRef.current?.pageFlip().flip(target),
      );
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
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.closest("input, textarea, select, [role='combobox']")
      )
        return;
      if (event.key === "ArrowRight") nextPage();
      if (event.key === "ArrowLeft") previousPage();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nextPage, previousPage]);

  const config = editorial?.config;
  const brandName =
    config?.cover.footerBrand?.split("·")[0]?.trim() || "GBL JUTE";
  // First page of each category (its intro page, or its first product page
  // when the intro is switched off), used by the overview's category list.
  const categoryFirstPage = new Map<string, number>();
  editorialPages.forEach((entry, index) => {
    if (entry.kind !== "overview" && !categoryFirstPage.has(entry.category.slug))
      categoryFirstPage.set(entry.category.slug, index + 1);
  });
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
    logoImage: "",
  };
  // "Add to quotation" (BOQ): shown only when the admin turned it on in the
  // book settings and quotations are enabled for the shop. It adds the
  // product the same way product cards do, from the full product record.
  const canAddToQuote =
    Boolean(config?.reader.showAddToQuote) &&
    showQuotation(appSettings?.data);
  const quotedIds = new Set(quoteItems.map((item) => item.productId));
  const addToQuote = async (item: BookItem) => {
    const productId = item.product.id;
    setAddingQuoteId(productId);
    try {
      const { data } = await fetchProduct({ id: productId, lang: language }).unwrap();
      const title = getProductTitle(data, language);
      // A page entry for one variant quotes that colour; a grouped entry (several colours)
      // opens the product so the buyer chooses, and the quotation never guesses a colour.
      const entrySku = !item.variants?.length ? item.variant?.sku : undefined;
      const entryVariant = entrySku ? data.variants?.find((variant) => variant.sku === entrySku) : undefined;
      if (!entryVariant && needsVariantChoice(data)) {
        toast.info(dictionary.quote.chooseVariant);
        router.push("/products/" + encodeURIComponent(productId));
        return;
      }
      dispatch(
        addQuoteItem(
          quoteDraftFromProduct(data, language, {
            name: title,
            image: productImageSrc(data.images?.[0]),
            variant: entryVariant ? quoteVariantOf(entryVariant) : onlyQuoteVariant(data),
          }),
        ),
      );
      toast.success(dictionary.quote.added);
    } catch {
      toast.error(text("addToQuoteFailed"));
    } finally {
      setAddingQuoteId(null);
    }
  };
  const renderQuoteButton = (item: BookItem, compactButton = false) => {
    if (!canAddToQuote) return null;
    const productId = item.product.id;
    const inQuote = quotedIds.has(productId);
    const busy = addingQuoteId === productId;
    const baseClass = `book-accent inline-flex items-center gap-1.5 rounded-full border font-semibold uppercase tracking-wider transition ${compactButton ? "px-2 py-1 text-[8px]" : "px-3 py-1.5 text-[10px]"}`;
    // Once added, the button leads to the quotation list instead of adding again.
    if (inQuote)
      return (
        <Link
          href='/wholesale'
          className={`${baseClass} border-[#1f3d2b] bg-[#1f3d2b] text-white hover:bg-[#14271c]`}
        >
          <svg viewBox='0 0 24 24' className='h-3 w-3' fill='none' aria-hidden='true'>
            <path d='m5 12 5 5 9-10' stroke='currentColor' strokeWidth='2.2' strokeLinecap='round' strokeLinejoin='round' />
          </svg>
          {dictionary.quote.added}
        </Link>
      );
    return (
      <button
        type='button'
        onClick={() => void addToQuote(item)}
        disabled={busy}
        aria-busy={busy}
        className={`${baseClass} border-[#1f3d2b] bg-[#fbf9f5] text-[#1f3d2b] hover:bg-[#1f3d2b] hover:text-white disabled:opacity-60`}
      >
        <svg viewBox='0 0 24 24' className='h-3 w-3' fill='none' aria-hidden='true'>
          <path d='M12 5v14M5 12h14' stroke='currentColor' strokeWidth='2.2' strokeLinecap='round' />
        </svg>
        {dictionary.quote.add}
      </button>
    );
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
    // On inside pages the header and footer get their own strip, so they
    // don't sit on top of the page's own header and page number. The cover
    // keeps them over its full-bleed image.
    const reserveStrips = pageNumber !== 0;
    return (
      <div
        className={`relative h-full w-full ${reserveStrips ? "flex flex-col" : ""}`}
      >
        {reserveStrips && readerSettings.header && (
          <div className='shrink-0 truncate pb-1.5 text-center text-xs font-semibold'>
            {readerSettings.header}
          </div>
        )}
        {reserveStrips ? (
          <div className='min-h-0 flex-1'>{content}</div>
        ) : (
          content
        )}
        {reserveStrips && readerSettings.footer && (
          <div className='shrink-0 truncate pt-1.5 text-center text-xs'>
            {readerSettings.footer}
          </div>
        )}
        {!reserveStrips && readerSettings.header && (
          <div className='pointer-events-none absolute left-[6%] right-[6%] top-[2%] z-30 text-center text-xs font-semibold'>
            {readerSettings.header}
          </div>
        )}
        {!reserveStrips && readerSettings.footer && (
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
        {brandName} · {text("naturalFiberSpain")}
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
        {(config?.contactPage.title ?? template.backTitle) && <h2 className='book-accent font-display text-4xl text-[#6e563b]'>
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
                <dt className='book-accent font-bold text-[#1f8a4c]'>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
      </div>
    </div>
  );
  const renderOverview = () => {
    const blocks = (config?.overview.blocks || []).filter(
      (block) => block.titleHighlight || block.titleRest || block.description,
    );
    const categories = (editorial?.categories || []).filter((cat) =>
      categoryFirstPage.has(cat.slug),
    );

    return (
      <div className='flex h-full min-h-0 flex-col p-3'>
        {/* Header */}
        <div className='border-b pb-2 text-[10px] uppercase tracking-widest text-[#6e563b]'>
          {brandName} · {text("collection").toUpperCase()}
        </div>

        {/* Title */}
        <h2 className='my-3 font-display text-2xl'>{text("collections")}</h2>

        {/* Admin overview blocks (shown only when configured) */}
        {blocks.length > 0 && (
          <div className='mb-3 grid shrink-0 grid-cols-2 gap-2'>
            {blocks.map((block, index) => (
              <div
                key={index}
                className={`rounded-sm border border-[#d8d0c3] p-2 ${block.bgVariant === "sand" ? "bg-[#e8dfd0]" : "bg-[#fbf9f5]"}`}
              >
                <div className='font-display text-sm leading-tight'>
                  {block.titleHighlight && (
                    <strong className='font-semibold text-[#1f8a4c]'>
                      {block.titleHighlight}
                    </strong>
                  )}{" "}
                  {block.titleRest}
                </div>
                {block.description && (
                  <div className='mt-1 line-clamp-2 text-[10px] leading-snug'>
                    {block.description}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Overview Content */}
        <div className='grid min-h-0 flex-1 grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)] gap-3'>
          {/* Main Image */}
          <div className='group min-h-0 overflow-hidden rounded-sm'>
            <div className='h-full w-full transition-transform duration-500 ease-out group-hover:scale-105'>
              {picture(
                readerSettings.overviewImage || editorial?.categories[0]?.image,
                text("collections"),
              )}
            </div>
          </div>

          {/* Categories */}
          <div className='min-h-0 overflow-y-auto pr-1'>
            {categories.map((category) => (
              <button
                key={category.slug}
                type='button'
                onClick={(event) => {
                  event.stopPropagation();

                  const target = categoryFirstPage.get(category.slug);
                  if (target) changePage(target);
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
                  <span className='book-accent block font-display text-sm leading-tight transition-colors duration-300 group-hover:text-[#8B5E3C]'>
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
            {config?.cover.footerBrand || brandName}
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
        {cat.heroSection.subtitle && <p className='book-accent text-xs font-bold uppercase tracking-widest text-[#1f8a4c]'>
          {cat.heroSection.subtitle}
        </p>}
        {cat.heroSection.title && <h2 className='book-accent mt-2 font-display text-4xl text-[#6e563b]'>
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
  const formatPrice = (value: number) =>
    new Intl.NumberFormat(LOCALE_INTL[language], {
      style: "currency",
      currency: "EUR",
    }).format(value);
  const variantDimensions = (variant?: Variant) =>
    [variant?.widthCm, variant?.heightCm, variant?.depthCm]
      .filter((value) => value != null)
      .join(" × ");
  const itemDetails = ({ product, variant, variants }: BookItem) => {
    const grouped = Boolean(variants?.length);
    // A set lists its pieces (L, M, S) with their own sizes instead of one size.
    const setPieces = product.setPieces?.length ? product.setPieces : [];
    const imageSources = [
      ...(variant?.images || []),
      variant?.image,
      ...(product.images || []),
      product.image,
      ...(variants || []).flatMap((entry) => [entry.image, ...(entry.images || [])]),
    ];
    return {
      grouped,
      title: grouped
        ? product.name
        : withoutSizeSuffix(variant?.title || product.name),
      price: !grouped && variant ? staffPrices[variant.sku] : undefined,
      images: [
        ...new Set(imageSources.filter((url): url is string => Boolean(url))),
      ].slice(0, 3),
      href:
        !grouped && variant?.sku
          ? "/catalogue/variants/" + encodeURIComponent(variant.sku)
          : "/products/" + encodeURIComponent(product.id),
      // Written for the product's shape by the server ("Ø 33 × H 30 cm"); older data falls back to W × H × D.
      dimensions: grouped || setPieces.length
        ? ""
        : variant?.sizeText || (variantDimensions(variant) ? `${variantDimensions(variant)} cm` : ""),
      sizeLabel: product.sizeLabel || text("dimensions"),
      setPieces,
      setLine: setPieces.length && product.setShort
        ? `${product.setShort} · ${text("perSet")}`
        : "",
      material: [
        product.materials,
        ...(grouped ? [] : [variant?.size, variant?.color]),
      ]
        .filter(Boolean)
        .join(" · "),
    };
  };
  type SetPieceRow = NonNullable<CatalogueProduct["setPieces"]>[number];
  const pieceSize = (piece: SetPieceRow) =>
    [piece.widthCm, piece.heightCm, piece.depthCm]
      .filter((value) => value != null)
      .join(" × ");
  const pieceText = (piece: SetPieceRow) =>
    piece.sizeText || (pieceSize(piece) ? `${pieceSize(piece)} cm` : "");
  const renderSetPieces = (pieces: SetPieceRow[], product: CatalogueProduct) => {
    const shapeHeader = product.sizeLabel || text("dimensions");
    const hasWeight = pieces.some((piece) => piece.weightKg);
    return (
      <table className='mt-1.5 w-full table-fixed border-collapse text-left text-[9px] normal-case leading-tight sm:text-[10px]'>
        <thead>
          <tr className='border-b border-[#6e563b]/50 uppercase tracking-wider'>
            <th className='w-[30%] py-1 pr-1 font-semibold'>{text("size")}</th>
            <th className='py-1 pr-1 font-semibold'>{shapeHeader}</th>
            {hasWeight && (
              <th className='w-[24%] py-1 text-right font-semibold'>{text("weight")}</th>
            )}
          </tr>
        </thead>
        <tbody>
          {pieces.map((piece, index) => (
            <tr key={index} className='border-b border-[#6e563b]/25 align-top'>
              <td className='break-words py-1 pr-1'>{piece.size}</td>
              <td className='break-words py-1 pr-1 tabular-nums'>{pieceText(piece) || "—"}</td>
              {hasWeight && (
                <td className='py-1 text-right tabular-nums'>{piece.weightKg ?? "—"}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    );
  };
  const renderVariantTable = (item: BookItem, maxRows: number) => {
    const list = item.variants || [];
    const shown = list.slice(0, maxRows);
    const hasPrice = shown.some((entry) => staffPrices[entry.sku]);
    const showCm = !item.product.setPieces?.length;
    return (
      <div className='mt-1.5 min-w-0'>
        <div className='mb-0.5 text-[9px] tracking-widest'>
          {text("variants")} ({list.length})
        </div>
        <table className='w-full table-fixed border-collapse text-left text-[9px] normal-case leading-tight sm:text-[10px]'>
          <thead>
            <tr className='border-b border-[#6e563b]/50 uppercase tracking-wider'>
              <th className='w-[34%] py-1 pr-1 font-semibold'>{text("sku")}</th>
              <th className='py-1 pr-1 font-semibold'>{text("variant")}</th>
              {showCm && <th className='w-[30%] py-1 pr-1 font-semibold'>{text("size")}</th>}
              {hasPrice && (
                <th className='w-[22%] py-1 text-right font-semibold'>EUR</th>
              )}
            </tr>
          </thead>
          <tbody>
            {shown.map((entry) => {
              const entryPrice = staffPrices[entry.sku];
              return (
                <tr
                  key={entry.sku}
                  className='border-b border-[#6e563b]/25 align-top'
                >
                  <td className='break-all py-1 pr-1'>
                    <Link
                      href={"/catalogue/variants/" + encodeURIComponent(entry.sku)}
                      className='underline-offset-2 hover:underline'
                    >
                      {entry.sku}
                    </Link>
                  </td>
                  <td className='break-words py-1 pr-1'>
                    {[entry.size, entry.color].filter(Boolean).join(" · ") ||
                      entry.title ||
                      "—"}
                  </td>
                  {showCm && (
                    <td className='break-words py-1 pr-1'>
                      {entry.sizeText ||
                        (variantDimensions(entry) ? `${variantDimensions(entry)} cm` : "—")}
                    </td>
                  )}
                  {hasPrice && (
                    <td className='py-1 text-right tabular-nums'>
                      {entryPrice ? formatPrice(entryPrice.price) : "—"}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.length > shown.length && (
          <Link
            href={"/products/" + encodeURIComponent(item.product.id)}
            className='mt-1 inline-block text-[9px] uppercase tracking-wider underline underline-offset-2'
          >
            +{list.length - shown.length} · {text("viewDetails")}
          </Link>
        )}
      </div>
    );
  };
  const renderFeature = (item: BookItem) => {
    const { product, variant } = item;
    const details = itemDetails(item);
    const { images, dimensions, price } = details;
    const productHref = details.href;
    return (
      <>
        <div className='relative my-2 min-h-0 flex-1'>
          <Link
            href={productHref}
            aria-label={`${text("viewDetails")}: ${product.name}`}
            className='absolute inset-x-0 inset-y-[5%] block overflow-hidden'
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
            <div className='absolute right-1 top-0 z-10 max-w-[30%] border border-[#6e563b]/40 bg-[#fbf9f5]/90 px-1.5 py-0.5 text-center text-[7px] font-semibold uppercase leading-tight tracking-wide sm:text-[8px]'>
              {text("customizationAvailable")}
            </div>
          )}
          {/* Only real extra photos are shown as details; no zoomed copies
              of the main photo. */}
          {images.slice(1, 3).map((detailImage, index, detailImages) => {
            const slot = index + 1;
            return (
              <div
                key={slot}
                className={`absolute z-10 w-[32%] ${slot === 1 ? "bottom-[11%] left-0 h-[32%]" : "bottom-[1%] right-[3%] h-[28%]"}`}
              >
                <Link
                  href={productHref}
                  aria-label={`${text("viewDetails")}: ${product.name} · ${text("detail")} ${slot}`}
                  className='relative block h-full w-full overflow-hidden border-2 border-[#6e563b] shadow-md'
                >
                  <CatalogImage
                    src={detailImage}
                    alt={`${product.name} · ${text("detail")} ${slot}`}
                    fill
                    sizes='(max-width: 640px) 30vw, 160px'
                    className='object-cover'
                  />
                </Link>
                <span className='block text-[9px] uppercase tracking-wider'>
                  {text("detail")} {slot}/{detailImages.length}
                </span>
              </div>
            );
          })}
        </div>
        <dl className='shrink-0 border-t border-[#6e563b]/50 text-[10px] uppercase leading-tight sm:text-xs'>
          <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 border-b border-[#6e563b]/40 py-1.5'>
            <dt className='min-w-0 break-words'>{text("bookProduct")}</dt>
            <dd className='min-w-0 break-words font-semibold'>
              {details.title}
            </dd>
          </div>
          {!details.grouped && (
            <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 border-b border-[#6e563b]/40 py-1.5'>
              <dt className='min-w-0 break-words'>{text("sku")}</dt>
              <dd className='min-w-0 break-all'>
                {variant?.sku || product.itemCode || "—"}
              </dd>
            </div>
          )}
          {dimensions && (
            <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 border-b border-[#6e563b]/40 py-1.5'>
              <dt className='min-w-0 break-words'>{details.sizeLabel}</dt>
              <dd className='min-w-0 break-words normal-case'>{dimensions}</dd>
            </div>
          )}
          {details.setLine && (
            <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 border-b border-[#6e563b]/40 py-1.5'>
              <dt className='min-w-0 break-words'>{text("set")}</dt>
              <dd className='min-w-0 break-words normal-case'>{details.setLine}</dd>
            </div>
          )}
          {details.material && (
            <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 border-b border-[#6e563b]/40 py-1.5'>
              <dt className='min-w-0 break-words'>{text("material")}</dt>
              <dd className='min-w-0 break-words'>{details.material}</dd>
            </div>
          )}
          {price && (
            <div className='grid grid-cols-[minmax(0,34%)_minmax(0,1fr)] gap-2 py-1.5'>
              <dt className='min-w-0'>EUR</dt>
              <dd className='min-w-0 break-words'>
                {formatPrice(price.price)} · {price.priceCode}
              </dd>
            </div>
          )}
        </dl>
        {details.setPieces.length > 0 && renderSetPieces(details.setPieces, product)}
        {details.grouped && renderVariantTable(item, details.setPieces.length ? 4 : 6)}
        {canAddToQuote && (
          <div className='flex shrink-0 justify-end pt-2'>
            {renderQuoteButton(item)}
          </div>
        )}
      </>
    );
  };
  const renderCard = (item: BookItem, layout: "row" | "tile") => {
    const { product, variant } = item;
    const details = itemDetails(item);
    const row = layout === "row";
    return (
      <div
        className={`flex min-h-0 min-w-0 overflow-hidden border border-[#6e563b]/40 p-2 ${row ? "flex-row gap-3" : "flex-col gap-1.5"}`}
      >
        <Link
          href={details.href}
          aria-label={`${text("viewDetails")}: ${details.title}`}
          className={`relative block overflow-hidden ${row ? "w-[42%] shrink-0" : "min-h-0 flex-1"}`}
        >
          {details.images[0] ? (
            <CatalogImage
              src={details.images[0]}
              alt={details.title}
              fill
              sizes={row ? "(max-width: 640px) 35vw, 220px" : "(max-width: 640px) 45vw, 240px"}
              className='object-contain'
            />
          ) : (
            picture(undefined, details.title)
          )}
          {product.customizable && (
            <span className='absolute left-0 top-0 max-w-[70%] border border-[#6e563b]/40 bg-[#fbf9f5]/90 px-1 py-px text-[6px] font-semibold uppercase leading-tight tracking-wide sm:text-[7px]'>
              {text("customizationAvailable")}
            </span>
          )}
        </Link>
        <div
          className={`min-w-0 text-[9px] uppercase leading-tight sm:text-[10px] ${row ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "shrink-0"}`}
        >
          <Link
            href={details.href}
            className='line-clamp-2 font-display text-sm font-semibold normal-case leading-snug hover:underline'
          >
            {details.title}
          </Link>
          {!details.grouped && (
            <div className='mt-1 break-all'>
              {text("sku")}: {variant?.sku || product.itemCode || "—"}
            </div>
          )}
          {details.dimensions && (
            <div className='mt-0.5 normal-case'>{details.dimensions}</div>
          )}
          {details.setLine && (
            <div className='mt-0.5 normal-case'>
              <div className='line-clamp-1'>{details.setLine}</div>
              <div className='line-clamp-2 tabular-nums'>
                {details.setPieces
                  .map((piece) => [piece.size, pieceText(piece)].filter(Boolean).join(" "))
                  .join(" · ")}
              </div>
            </div>
          )}
          {details.material && (row || !details.grouped) && (
            <div className='mt-0.5 line-clamp-1'>{details.material}</div>
          )}
          {details.price && (
            <div className='mt-0.5 font-semibold tabular-nums'>
              {formatPrice(details.price.price)} · {details.price.priceCode}
            </div>
          )}
          {details.grouped && renderVariantTable(item, row ? 4 : 2)}
          {canAddToQuote && (
            <div className='mt-1.5 shrink-0'>{renderQuoteButton(item, true)}</div>
          )}
        </div>
      </div>
    );
  };
  const renderPage = (pageNumber: number) => {
    const current = editorialPages[pageNumber - 1];
    if (current?.kind === "overview") return renderOverview();
    if (current?.kind === "hero") return renderHero(current.category);
    const first = current?.kind === "products" ? current.items[0] : undefined;
    if (current?.kind !== "products" || !first) return null;
    const single = productsPerPage === 1;
    return (
      <article className='flex h-full min-h-0 flex-col text-[#1e1e1e]'>
        <div className='flex shrink-0 items-center justify-between border-b border-[#6e563b]/50 pb-2 text-[10px] uppercase tracking-[0.16em]'>
          {/* Admin logo when uploaded; otherwise the brand name as text. */}
          {readerSettings.logoImage ? (
            <CatalogImage
              src={readerSettings.logoImage}
              alt={brandName}
              width={320}
              height={80}
              className='h-7 w-auto max-w-[55%] object-contain object-left sm:h-9'
            />
          ) : (
            <div>
              <span className='block font-display text-xl font-semibold tracking-normal sm:text-2xl'>
                {brandName}
              </span>
              <span className='block text-[8px]'>
                {text("naturalFiberSpain")}
              </span>
            </div>
          )}
          {!single && (
            <span className='max-w-[45%] text-right'>
              {current.category.name}
            </span>
          )}
        </div>
        {single ? (
          renderFeature(first)
        ) : (
          <div
            className={`my-2 grid min-h-0 flex-1 gap-2 ${productsPerPage === 2 ? "grid-rows-2" : "grid-cols-2 grid-rows-2"}`}
          >
            {current.items.map((item) => (
              <div
                key={item.variant?.sku || item.product.id}
                className='grid min-h-0 min-w-0'
              >
                {renderCard(item, productsPerPage === 2 ? "row" : "tile")}
              </div>
            ))}
          </div>
        )}
        <div className='pt-2 text-right text-[8px] tracking-widest text-[#baa997]'>
          {pageNumber} / {contentPageCount}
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
        /* page-flip skips a flip only when the pressed element itself is a
           link or button, so clicks pass through their inner content. */
        .book-reader-page :is(a, button) * {
          pointer-events: none;
        }
        /* touch-action stops at the nearest scroll container, so inner
           scrollers (such as the overview list) must also leave sideways
           swipes to the page. Off while zoomed, so the page can be panned. */
        [data-book-swipe] * {
          touch-action: pan-y;
        }
        .book-reader-page::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(90deg, rgba(35, 27, 18, .12), transparent 7%, transparent 93%, rgba(35, 27, 18, .1));
        }
        .book-reader-content-page :is(h1, h2, h3, p, span, dt, dd, a) {
          font-family: inherit !important;
        }
        /* The admin text colour applies to body text; design accents
           (green labels, brown headings) keep their own colour. */
        .book-reader-content-page :is(h1, h2, h3, p, span, dt, dd, a):not(.book-accent) {
          color: var(--book-page-text) !important;
        }
        .book-reader-content-page p {
          font-size: inherit !important;
        }
        /* Arabic: the site keeps the layout LTR and lets each text block take
           its direction from its content (globals.css). The book also puts
           text in span, strong and div elements, so those follow the same rule. */
        html[lang='ar'] .book-reader-page :is(span, strong, div) {
          unicode-bidi: plaintext;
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
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label={text(soundOn ? "pageSoundOff" : "pageSoundOn")}
              title={text(soundOn ? "pageSoundOff" : "pageSoundOn")}
              className={iconButtonClass}
            >
              <svg
                viewBox='0 0 24 24'
                className='h-5 w-5'
                fill='none'
                aria-hidden='true'
              >
                <path
                  d='M4 9.5h3.5L12 5.5v13l-4.5-4H4z'
                  stroke='currentColor'
                  strokeWidth='1.7'
                  strokeLinejoin='round'
                />
                {soundOn ? (
                  <path
                    d='M15.5 9a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11'
                    stroke='currentColor'
                    strokeWidth='1.7'
                    strokeLinecap='round'
                  />
                ) : (
                  <path
                    d='m16 9.5 5 5m0-5-5 5'
                    stroke='currentColor'
                    strokeWidth='1.7'
                    strokeLinecap='round'
                  />
                )}
              </svg>
            </button>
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
        <div className='absolute inset-0 overflow-hidden'>
          {!measured ? (
            <div className='flex h-full w-full items-center justify-center'>
              <div
                aria-hidden='true'
                className='h-[70vh] w-[min(80vw,520px)] animate-pulse rounded-xl bg-[#e8dfd0]/60 motion-reduce:animate-none'
              />
            </div>
          ) : editorialPages.length ? (
            <div className='relative h-full w-full'>
              {/* Space between the toolbar and the bottom controls. With zoom
                  on it scrolls, so the enlarged page can be panned. */}
              <div
                className={
                  "absolute inset-x-0 flex " +
                  (zoom ? "overflow-auto overscroll-contain" : "overflow-hidden")
                }
                style={{ top: TOOLBAR_SPACE, bottom: bottomSpace }}
              >
              {staticPages ? (
                <div
                  className='relative m-auto shrink-0'
                  data-book-swipe={zoom ? undefined : ""}
                  onPointerDown={(event) => {
                    swiped.current = false;
                    swipeStart.current = zoom
                      ? null
                      : { x: event.clientX, y: event.clientY };
                  }}
                  onPointerUp={(event) => {
                    const start = swipeStart.current;
                    swipeStart.current = null;
                    if (!start) return;
                    const dx = event.clientX - start.x;
                    const dy = event.clientY - start.y;
                    if (
                      Math.abs(dx) < SWIPE_MIN_DISTANCE ||
                      Math.abs(dx) < Math.abs(dy) * 1.5
                    )
                      return;
                    swiped.current = true;
                    if (dx < 0) nextPage();
                    else previousPage();
                  }}
                  onPointerCancel={() => {
                    swipeStart.current = null;
                  }}
                  onClickCapture={(event) => {
                    // A mouse drag that turned the page must not also open a link.
                    if (swiped.current) {
                      swiped.current = false;
                      event.preventDefault();
                      event.stopPropagation();
                    }
                  }}
                  style={
                    {
                      width: pageWidth,
                      height: pageHeight,
                      touchAction: zoom ? "auto" : "pan-y",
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
                  ) : (
                    // Same frame, padding and text styling as the flip book's
                    // pages, back cover included.
                    <section
                      className='book-reader-page book-reader-content-page h-full min-w-0 overflow-hidden rounded-xl border border-[#d8d0c3] p-4 sm:p-6'
                      aria-label={
                        page === lastPage
                          ? text("backCover")
                          : `${text("page")} ${page}`
                      }
                    >
                      {page === lastPage
                        ? decoratePage(lastPage, renderBack())
                        : decoratePage(page, renderPage(page))}
                    </section>
                  )}
                </div>
              ) : (
                  <div
                    className='relative m-auto shrink-0 transition-transform duration-[650ms] ease-out'
                    style={{
                      width: pageWidth * 2,
                      height: pageHeight,
                      transform: !bookOpened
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
                      clickEventForward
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
                        hiddenPage={!isFlipPageVisible(0)}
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
                          hiddenPage={!isFlipPageVisible(index + 1)}
                        >
                          {/* Far-away pages stay empty to keep large books fast;
                              the page element itself stays for page-flip. */}
                          {Math.abs(index + 1 - page) <= RENDER_WINDOW ||
                          Math.abs(index + 1 - renderAround) <= RENDER_WINDOW
                            ? decoratePage(index + 1, renderPage(index + 1))
                            : null}
                        </BookPage>
                      ))}
                      <BookPage
                        textColor={readerSettings.textColor}
                        textSize={readerSettings.textSize}
                        fontFamily={readerSettings.fontFamily}
                        backgroundImage={readerSettings.collectionImage}
                        pageColor={readerSettings.pageColor}
                        hiddenPage={!isFlipPageVisible(lastPage)}
                      >
                        {decoratePage(lastPage, renderBack())}
                      </BookPage>
                    </HTMLFlipBook>
                  </div>
              )}
              </div>
              <nav
                className={
                  compact
                    ? "absolute inset-x-0 bottom-0 z-20 flex items-center justify-center gap-4 px-3"
                    : "pointer-events-none absolute inset-y-0 left-0 right-0 z-20 flex items-center justify-between px-2 sm:px-4"
                }
                style={compact ? { height: BOTTOM_SPACE_COMPACT } : undefined}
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
                  {pageLabel}
                </span>
                {compact && (
                  <span
                    aria-hidden='true'
                    className='min-w-[7rem] rounded-full border border-[#223b33]/20 bg-[#fbf9f5]/90 px-3 py-1 text-center text-xs tabular-nums text-[#223b33] shadow-sm'
                  >
                    {pageLabel}
                  </span>
                )}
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
              {!compact && (
                <div
                  aria-hidden='true'
                  className='pointer-events-none absolute bottom-2 left-1/2 z-20 -translate-x-1/2 rounded-full border border-[#223b33]/20 bg-[#fbf9f5]/90 px-3 py-0.5 text-[11px] tabular-nums text-[#223b33] shadow-sm'
                >
                  {pageLabel}
                </div>
              )}
            </div>
          ) : (
            <div className='flex h-full w-full items-center justify-center'>
              <div className='rounded bg-white p-16 text-center'>
                {text("noPublishedProducts")}
              </div>
            </div>
          )}
        </div>
        {!editorial && result.page * result.limit < result.total && (
          <p
            className='absolute right-3 z-30 rounded-lg bg-[#fbf9f5]/90 p-2 text-sm shadow'
            style={{ bottom: compact ? BOTTOM_SPACE_COMPACT + 8 : 12 }}
          >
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
