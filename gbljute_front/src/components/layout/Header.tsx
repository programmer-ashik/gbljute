'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAppDispatch, useAppSelector } from '@/store';
import { setCurrency, setLanguage } from '@/store';
import {
  useGetCartQuery,
  useGetCategoryTreeQuery,
  useGetCmsContentQuery,
} from '@/services/api';
import { MegaMenu } from './MegaMenu';
import { t } from '@/i18n/dictionary';
import { categoryHref } from '@/utils/product';
import { categoryDisplayName } from '@/utils/categoryDisplay';
import { flattenCategoryDescendants } from '@/utils/categoryTree';
import { useShopCurrency } from '@/hooks/useShopCurrency';
import { LOCALE_LABELS, LOCALE_NAMES, resolveActiveLocales, SUPPORTED_LOCALES, withLocalePath } from '@/i18n/locales';
import type { AppLocale } from '@/i18n/locales';
import type { CmsPublicContent, CurrencyCode } from '@/types';
import { safeImageSrc, useImageFallback } from '@/utils/image';

const CURRENCIES: Array<{ code: CurrencyCode; label: string }> = [
  { code: 'EUR', label: 'EUR €' },
  { code: 'USD', label: 'USD $' },
  { code: 'GBP', label: 'GBP £' },
];
const DOCK_LABELS: Record<AppLocale, { products: string; b2b: string; categories: string; catalogue: string; close: string }> = {
  en: { products: 'Products', b2b: 'B2B', categories: 'Categories', catalogue: 'Catalogue', close: 'Close menu' },
  es: { products: 'Productos', b2b: 'B2B', categories: 'Categorías', catalogue: 'Catálogo', close: 'Cerrar menú' },
  nl: { products: 'Producten', b2b: 'B2B', categories: 'Categorieën', catalogue: 'Catalogus', close: 'Menu sluiten' },
  de: { products: 'Produkte', b2b: 'B2B', categories: 'Kategorien', catalogue: 'Katalog', close: 'Menü schließen' },
  ar: { products: 'المنتجات', b2b: 'للشركات', categories: 'الفئات', catalogue: 'الكتالوج', close: 'إغلاق القائمة' },
};


/**
 * Cloudinary uploads can be several MB. Ask Cloudinary for a header-sized copy
 * (empty margins trimmed, 96 px high for 3× screens) in the best format the browser accepts.
 */
function headerLogoSrc(src: string): string {
  const marker = '/image/upload/';
  const index = src.indexOf(marker);
  if (!src.startsWith('https://res.cloudinary.com/') || index < 0) return src;
  return `${src.slice(0, index + marker.length)}e_trim/h_96,c_fit,f_auto,q_auto/${src.slice(index + marker.length)}`;
}

export function Header({ initialCms }: { initialCms?: CmsPublicContent | null }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const isHome = pathname === '/';
  const { language } = useAppSelector((state) => state.locale);
  const { currency, canChangeCurrency, ready, usdtOnly } = useShopCurrency();
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const guestItems = useAppSelector((state) => state.guestCart.items);
  const copy = t(language);
  const [hasMounted, setHasMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMobileCategory, setOpenMobileCategory] = useState<string | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);
  const lastScrollY = useRef(0);
  const dockRef = useRef<HTMLDivElement>(null);
  const languagePanelRef = useRef<HTMLDivElement>(null);
  const islandRef = useRef<HTMLDivElement>(null);

  const { data: treeData } = useGetCategoryTreeQuery();
  const { data: cmsData } = useGetCmsContentQuery({ lang: language });
  const cms = cmsData?.data ?? initialCms ?? null;
  const activeLocales = resolveActiveLocales(
    cms?.activeLanguages?.length ? cms.activeLanguages : SUPPORTED_LOCALES,
  );
  const dockLabels = DOCK_LABELS[language as AppLocale] ?? DOCK_LABELS.en;
  const navItems = [
    { href: '/products', label: dockLabels.products },
    { href: '/wholesale', label: dockLabels.b2b },
    { href: '/categories', label: dockLabels.categories },
    { href: '/catalogue', label: dockLabels.catalogue },
  ];
  const sessionReady = hasMounted && isAuthenticated;
  const { data: cartData } = useGetCartQuery(undefined, { skip: !sessionReady });

  const categories = Array.isArray(treeData?.data) ? treeData.data.filter(Boolean) : [];
  const cartCount = !hasMounted
    ? 0
    : sessionReady
      ? (Array.isArray(cartData?.data?.items) ? cartData.data.items : []).reduce((sum, item) => sum + (Number(item?.quantity) || 0), 0)
      : guestItems.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    setHasMounted(true);
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 80);
      // The bottom menu steps aside while reading down the page and comes back on the way up,
      // near the top and at the end of the page.
      const delta = y - lastScrollY.current;
      const nearEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 120;
      if (y < 120 || nearEnd || delta < -6) setDockHidden(false);
      else if (delta > 6) setDockHidden(true);
      lastScrollY.current = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    // Layout always stays LTR; Arabic text direction is handled per text block in globals.css.
    document.documentElement.dir = 'ltr';
  }, [language]);

  useEffect(() => {
    setShopOpen(false);
    setCurrencyOpen(false);
    setLanguageOpen(false);
    setMobileOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen && !shopOpen && !searchOpen && !languageOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setShopOpen(false);
        setSearchOpen(false);
        setLanguageOpen(false);
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [mobileOpen, shopOpen, searchOpen, languageOpen]);

  useEffect(() => {
    if (!activeLocales.includes(language as AppLocale) && activeLocales[0]) {
      dispatch(setLanguage(activeLocales[0]));
    }
  }, [activeLocales, language, dispatch]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!islandRef.current?.contains(event.target as Node)) {
        setCurrencyOpen(false);
      }
      if (!languagePanelRef.current?.contains(event.target as Node) && !islandRef.current?.contains(event.target as Node)) {
        setLanguageOpen(false);
      }
      if (!dockRef.current?.contains(event.target as Node)) {
        setShopOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const switchLanguage = (code: AppLocale) => {
    dispatch(setLanguage(code));
    setLanguageOpen(false);
    const next = withLocalePath(pathname, code);
    // Prefer client locale state + RTK lang queries over a full RSC refresh
    // (refresh remounts the tree and causes the shaky language toggle).
    if (next !== pathname) {
      router.push(next);
    }
  };
  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    router.push(value ? `/products?search=${encodeURIComponent(value)}` : '/products');
    setMobileOpen(false);
    setSearchOpen(false);
  };

  const logoUrl = cms?.logo?.url ? headerLogoSrc(safeImageSrc(cms.logo.url)) : '';
  const logo = logoUrl ? (
    <img
      src={logoUrl}
      onError={useImageFallback}
      alt={cms?.logo?.alt || copy.brand}
      className="h-9 w-auto max-w-[180px] object-contain"
    />
  ) : (
    copy.brand
  );
  // The brand mark is large and centred over the home hero, then shrinks into the top-left
  // corner on scroll (and on every other page). An uploaded logo keeps its own colours on a
  // light pill, so it reads on any hero photo; without one, the brand name is white text.
  const homeHero = isHome && !scrolled;
  const brandBadge = logoUrl
    ? `rounded-full border border-line bg-canvas/95 shadow-xl backdrop-blur-xl [&_img]:w-auto [&_img]:transition-[height,max-width] [&_img]:duration-500 motion-reduce:[&_img]:transition-none ${
        homeHero
          ? 'left-1/2 top-20 -translate-x-1/2 px-5 py-3 sm:top-14 sm:px-7 sm:py-4 [&_img]:h-10 [&_img]:max-w-[12rem] sm:[&_img]:h-14 sm:[&_img]:max-w-[17rem]'
          : 'left-3 top-2 translate-x-0 px-3 py-2.5 sm:left-6 sm:top-3 sm:px-4 sm:py-2 [&_img]:h-[1.4rem] [&_img]:max-w-[5.75rem] sm:[&_img]:h-8 sm:[&_img]:max-w-[9.5rem]'
      }`
    : `text-white drop-shadow-lg ${
        homeHero
          ? 'left-1/2 top-20 -translate-x-1/2 text-4xl sm:top-14 sm:text-6xl'
          : 'left-3 top-2 translate-x-0 rounded-full bg-neutral-950/85 px-3 py-3 text-lg backdrop-blur-xl sm:left-6 sm:top-3'
      }`;

  return (
    <header className="absolute inset-x-0 top-0 z-50">
      <Link href="/" aria-label={copy.brand} className={`fixed z-[96] font-display font-semibold tracking-tight transition-[top,left,transform,font-size,padding] duration-500 ease-out motion-reduce:transition-none ${brandBadge}`}>
        {homeHero && !logoUrl ? copy.brand.toUpperCase() : logo}
      </Link>
      <div ref={islandRef} className="fixed right-3 top-2 z-[95] flex h-12 max-w-[calc(100vw-8rem)] items-center gap-0 rounded-full border border-white/20 bg-neutral-950/85 px-1 text-white shadow-xl backdrop-blur-xl sm:right-6 sm:top-3 sm:gap-1 sm:px-3">
        <Link href={isAuthenticated ? '/account/quotations' : '/login'} className="flex h-10 shrink-0 items-center rounded-full px-1.5 text-[10px] hover:bg-white/15 sm:px-2 sm:text-xs">{isAuthenticated ? copy.nav.account : copy.nav.login}</Link>
        <Link href="/cart" className="flex h-10 shrink-0 items-center rounded-full px-1.5 text-[10px] hover:bg-white/15 sm:px-2 sm:text-xs">{copy.nav.cart}{cartCount > 0 ? ` (${cartCount})` : ''}</Link>
        <button type="button" aria-label={copy.nav.language} aria-expanded={languageOpen} onClick={() => { setCurrencyOpen(false); setLanguageOpen((open) => !open); }} className="flex h-10 shrink-0 items-center rounded-full px-1.5 text-[10px] hover:bg-white/15 sm:px-2 sm:text-xs">{LOCALE_LABELS[language as AppLocale] ?? language} ▾</button>
        {canChangeCurrency ? <div className="relative shrink-0"><button type="button" aria-expanded={currencyOpen} onClick={() => { setLanguageOpen(false); setCurrencyOpen((open) => !open); }} className="flex h-10 items-center rounded-full px-1.5 text-[10px] hover:bg-white/15 sm:px-2 sm:text-xs">{currency} ▾</button>{currencyOpen && <div className="absolute right-0 top-full mt-2 min-w-20 rounded-lg border border-line bg-canvas p-1 text-ink shadow-xl">{CURRENCIES.map((item) => <button key={item.code} type="button" onClick={() => { dispatch(setCurrency(item.code)); setCurrencyOpen(false); }} className="block w-full rounded px-2 py-2 text-left text-xs hover:bg-sand/60">{item.label}</button>)}</div>}</div> : ready ? <span className="shrink-0 px-1.5 text-[10px] sm:px-2 sm:text-xs">{usdtOnly ? 'USDT' : currency}</span> : null}
      </div>
      {languageOpen && <div ref={languagePanelRef} className="fixed right-16 top-16 z-[105] w-48 rounded-lg border border-line bg-canvas/95 p-1 text-ink shadow-xl backdrop-blur-xl sm:right-20">
        <div className="flex items-center justify-between border-b border-line px-2 py-1.5"><span className="text-xs font-semibold">{copy.nav.language}</span><button type="button" onClick={() => setLanguageOpen(false)} aria-label={dockLabels.close} className="rounded px-1.5 py-0.5 text-xs hover:bg-sand/60">✕</button></div>
        <div role="group" aria-label={copy.nav.language} className="py-1">{activeLocales.map((code) => <button key={code} type="button" aria-pressed={code === language} onClick={() => switchLanguage(code)} className={`block w-full rounded px-2 py-2 text-left text-xs transition-colors hover:bg-sand/60 ${code === language ? 'bg-sand/50 font-semibold' : ''}`}>{LOCALE_LABELS[code]} · {LOCALE_NAMES[code]}</button>)}</div>
      </div>}

      {shopOpen && <button type="button" aria-label={dockLabels.close} onClick={() => setShopOpen(false)} className="fixed inset-0 z-[100] hidden bg-black/40 backdrop-blur-[2px] md:block" />}
      {/* Compact floating menu: a small pill, hidden while scrolling down; it stays while one of its panels is open or it has keyboard focus. */}
      <div
        ref={dockRef}
        className={`fixed bottom-3 left-1/2 z-[110] -translate-x-1/2 rounded-full border border-neutral-700/80 bg-[#181818]/90 p-1 shadow-[0_8px_28px_rgba(0,0,0,0.28)] backdrop-blur-xl transition-[translate,opacity] duration-300 ease-out focus-within:pointer-events-auto focus-within:translate-y-0 focus-within:opacity-100 motion-reduce:transition-none md:bottom-4 md:rounded-2xl ${
          dockHidden && !shopOpen && !searchOpen && !mobileOpen ? 'pointer-events-none translate-y-[calc(100%+1.5rem)] opacity-0' : ''
        }`}
      >
        <nav aria-label={copy.nav.menu} className="hidden h-10 items-stretch gap-0.5 md:flex">
          {navItems.map((item) => item.href === '/categories' ? (
            <button key={item.href} type="button" aria-expanded={shopOpen} aria-controls="bottom-category-menu" onClick={() => { setSearchOpen(false); setShopOpen((open) => !open); }} className="flex items-center justify-center whitespace-nowrap rounded-xl px-4 text-sm text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white">
              {item.label} <span aria-hidden className={`ml-2 inline-block transition-transform duration-200 ${shopOpen ? 'rotate-180' : ''}`}>⌃</span>
            </button>
          ) : (
            <Link key={item.href} href={item.href} onMouseEnter={() => setShopOpen(false)} className={`flex items-center justify-center whitespace-nowrap rounded-xl px-4 text-sm transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white ${pathname === item.href || pathname.startsWith(`${item.href}/`) ? 'bg-white/15 text-white' : 'text-neutral-200'}`}>{item.label}</Link>
          ))}
          <button type="button" aria-label={copy.nav.search} aria-expanded={searchOpen} onClick={() => { setShopOpen(false); setSearchOpen((open) => !open); }} className="flex w-10 items-center justify-center rounded-xl text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
          </button>
        </nav>
        <button type="button" className="flex h-11 items-center justify-center gap-2.5 rounded-full px-5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-white md:hidden" onClick={() => setMobileOpen(true)} aria-label={copy.nav.menu} aria-expanded={mobileOpen}>
          <span className="flex flex-col gap-1.5" aria-hidden><span className="h-px w-5 bg-white"/><span className="h-px w-5 bg-white"/></span>{copy.nav.menu}
        </button>
        <div id="bottom-category-menu" className="hidden md:block">
          <MegaMenu open={shopOpen} placement="bottom" categories={categories} language={language} onNavigate={() => setShopOpen(false)} />
        </div>
        {searchOpen && <form onSubmit={onSearch} className="absolute bottom-full right-0 mb-3 w-[min(92vw,24rem)] rounded-lg border border-line bg-canvas p-4 shadow-xl">
          <label htmlFor="dock-search" className="mb-2 block text-sm text-ink">{copy.nav.search}</label>
          <div className="flex gap-2"><input id="dock-search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink"/><button type="submit" className="bg-ink px-4 text-sm text-white">{copy.nav.search}</button></div>
        </form>}
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[120] overflow-y-auto bg-canvas px-4 pb-24 pt-5 md:hidden">
          <div className="mb-5 flex items-center justify-between"><Link href="/" onClick={() => setMobileOpen(false)} className="font-display text-lg font-semibold text-ink">{logo}</Link><button type="button" onClick={() => setMobileOpen(false)} aria-label={dockLabels.close} className="rounded border border-line px-3 py-2 text-ink">✕</button></div>
          <form onSubmit={onSearch}>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.nav.search}
              className="w-full border-b border-line bg-transparent py-2 text-sm outline-none"
            />
          </form>
          <div className="mt-5 flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.16em]">
            {navItems.map((item) => (
              <div key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 text-ink-muted"
                >
                  {item.label}
                </Link>
                {item.href === '/categories'
                  ? <><Link href="/categories" onClick={() => setMobileOpen(false)} className="block py-2 pl-3 text-ink">{({ en: 'All Categories', es: 'Todas las categorías', nl: 'Alle categorieën', de: 'Alle Kategorien', ar: 'جميع الفئات' } as Record<AppLocale, string>)[language as AppLocale]}</Link>{categories.map((category) => {
                      const descendants = flattenCategoryDescendants(Array.isArray(category.children) ? category.children : []);
                      const expanded = openMobileCategory === category._id;
                      return (
                        <div key={category._id} className="bg-canvas">
                          <div className="flex items-center justify-between">
                            <Link
                              href={categoryHref(category)}
                              onClick={() => setMobileOpen(false)}
                              className="flex flex-1 items-center gap-3 py-2 pl-3 text-ink-muted"
                            >
                              {category.image ? (
                                <img
                                  src={category.image}
                                  alt=""
                                  className="h-7 w-7 rounded-full object-cover"
                                />
                              ) : null}
                              {categoryDisplayName(category, language)}
                            </Link>
                            {descendants.length > 0 ? (
                              <button
                                type="button"
                                aria-expanded={expanded}
                                onClick={() =>
                                  setOpenMobileCategory(expanded ? null : category._id)
                                }
                                className="px-2 py-2 text-ink-muted"
                              >
                                {expanded ? '–' : '+'}
                              </button>
                            ) : null}
                          </div>
                          {descendants.length > 0 ? (
                            <div
                              className={`overflow-hidden bg-canvas pl-6 transition-[max-height] duration-200 ${
                                expanded ? 'max-h-[32rem]' : 'max-h-0'
                              }`}
                            >
                              {descendants.map((child) => (
                                <Link
                                  key={child._id}
                                  href={categoryHref(category, child)}
                                  onClick={() => setMobileOpen(false)}
                                  className="block py-2 text-ink-muted"
                                  style={{ paddingLeft: `${(child.depth - 1) * 0.75}rem` }}
                                >
                                  {categoryDisplayName(child, language)}
                                </Link>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}</>
                  : null}
              </div>
            ))}
            <div className="flex flex-wrap gap-3 pt-3 text-[11px] text-ink-muted">
              <label className="flex items-center gap-2">
                <span className="uppercase tracking-[0.16em]">{copy.nav.language}</span>
                <select
                  value={activeLocales.includes(language as AppLocale) ? language : activeLocales[0]}
                  onChange={(event) => {
                    switchLanguage(event.target.value as AppLocale);
                    setMobileOpen(false);
                  }}
                  className="border border-line bg-canvas px-2 py-1 text-[11px] uppercase tracking-[0.14em] text-ink"
                >
                  {activeLocales.map((code) => (
                    <option key={code} value={code}>
                      {LOCALE_LABELS[code]} — {LOCALE_NAMES[code]}
                    </option>
                  ))}
                </select>
              </label>
              {canChangeCurrency ? (
                <label className="flex items-center gap-2">
                  <span className="uppercase tracking-[0.16em]">Currency</span>
                  <select
                    value={currency}
                    onChange={(event) => {
                      dispatch(setCurrency(event.target.value as CurrencyCode));
                      setMobileOpen(false);
                    }}
                    className="border border-line bg-canvas px-2 py-1 text-[11px] uppercase tracking-[0.14em] text-ink"
                  >
                    {CURRENCIES.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : ready ? (
                <span className="uppercase tracking-[0.16em] text-ink">
                  {usdtOnly ? 'USDT' : currency}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
