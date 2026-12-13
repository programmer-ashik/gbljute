'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAppDispatch, useAppSelector } from '@/store';
import { logout, setCurrency, setLanguage } from '@/store';
import {
  useGetCartQuery,
  useGetCategoryTreeQuery,
  useGetCmsContentQuery,
  useLogoutMutation,
} from '@/services/api';
import { MegaMenu } from './MegaMenu';
import { CmsLink } from '@/components/cms/CmsLink';
import { t } from '@/i18n/dictionary';
import { categoryHref } from '@/utils/product';
import { categoryDisplayName } from '@/utils/categoryDisplay';
import { flattenCategoryDescendants } from '@/utils/categoryTree';
import { isShopHref, resolveNav } from '@/utils/cms';
import { useShopCurrency } from '@/hooks/useShopCurrency';
import { LOCALE_LABELS, LOCALE_NAMES, resolveActiveLocales, SUPPORTED_LOCALES, withLocalePath } from '@/i18n/locales';
import type { AppLocale } from '@/i18n/locales';
import type { CmsPublicContent, CurrencyCode, Language } from '@/types';
import { safeImageSrc, useImageFallback } from '@/utils/image';

const CURRENCIES: Array<{ code: CurrencyCode; label: string }> = [
  { code: 'EUR', label: 'EUR €' },
  { code: 'USD', label: 'USD $' },
  { code: 'GBP', label: 'GBP £' },
];

export function Header({ initialCms }: { initialCms?: CmsPublicContent | null }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const { language } = useAppSelector((state) => state.locale);
  const { currency, canChangeCurrency, ready, usdtOnly } = useShopCurrency();
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const guestItems = useAppSelector((state) => state.guestCart.items);
  const copy = t(language);
  const [hasMounted, setHasMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMobileCategory, setOpenMobileCategory] = useState<string | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const shopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currencyRef = useRef<HTMLDivElement>(null);
  const languageRef = useRef<HTMLDivElement>(null);

  const { data: treeData } = useGetCategoryTreeQuery();
  const { data: cmsData } = useGetCmsContentQuery({ lang: language });
  const cms = cmsData?.data ?? initialCms ?? null;
  const activeLocales = resolveActiveLocales(
    cms?.activeLanguages?.length ? cms.activeLanguages : SUPPORTED_LOCALES,
  );
  // Dictionary-first: nav titles always follow the active language toggle.
  const navItems = resolveNav(cms, copy);
  const sessionReady = hasMounted && isAuthenticated;
  const { data: cartData } = useGetCartQuery(undefined, { skip: !sessionReady });
  const [logoutRequest] = useLogoutMutation();

  const categories = Array.isArray(treeData?.data) ? treeData.data.filter(Boolean) : [];
  const cartCount = !hasMounted
    ? 0
    : sessionReady
      ? (Array.isArray(cartData?.data?.items) ? cartData.data.items : []).reduce((sum, item) => sum + (Number(item?.quantity) || 0), 0)
      : guestItems.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  useEffect(() => {
    setShopOpen(false);
    setCurrencyOpen(false);
    setLanguageOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!activeLocales.includes(language as AppLocale) && activeLocales[0]) {
      dispatch(setLanguage(activeLocales[0]));
    }
  }, [activeLocales, language, dispatch]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!currencyRef.current?.contains(event.target as Node)) {
        setCurrencyOpen(false);
      }
      if (!languageRef.current?.contains(event.target as Node)) {
        setLanguageOpen(false);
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
  const navClass = (href: string) => {
    const shop = isShopHref(href);
    const active = href === '/'
      ? pathname === '/'
      : shop
        ? pathname === '/categories' ||
          pathname.startsWith('/categories/') ||
          pathname === '/products' ||
          pathname.startsWith('/products/')
        : pathname === href || pathname.startsWith(`${href}/`);
    return `text-xs font-semibold uppercase tracking-[0.18em] ${
      active ? 'text-ink' : 'text-ink-muted hover:text-ink'
    }`;
  };

  const openShop = () => {
    if (shopTimer.current) clearTimeout(shopTimer.current);
    setCurrencyOpen(false);
    setLanguageOpen(false);
    setShopOpen(true);
  };

  const closeShop = () => {
    shopTimer.current = setTimeout(() => setShopOpen(false), 160);
  };

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    router.push(value ? `/products?search=${encodeURIComponent(value)}` : '/products');
    setMobileOpen(false);
  };

  const onLogout = async () => {
    try {
      await logoutRequest().unwrap();
    } catch {
      /* cookies may already be cleared */
    }
    dispatch(logout());
    router.push('/');
  };

  const logo = cms?.logo?.url ? (
    <img
    src={safeImageSrc(cms.logo.url)}
    onError={useImageFallback}
      alt={cms.logo.alt || copy.brand}
      className="h-9 w-auto max-w-[180px] object-contain"
    />
  ) : (
    copy.brand
  );

  const hasShopNav = navItems.some((item) => isShopHref(item.href));

  return (
    <header className="relative sticky top-0 z-50 border-b border-line bg-canvas">
      <div className="relative z-[80] hidden border-b border-line bg-canvas text-[11px] uppercase tracking-[0.18em] text-ink-muted md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-6 py-2">
            <p className="min-w-0 truncate pr-4">{copy.tagline}</p>
          <div className="flex items-center gap-5">
            <div ref={languageRef} className="relative z-[90]">
              <button
                type="button"
                aria-expanded={languageOpen}
                aria-haspopup="listbox"
                aria-label={copy.nav.language}
                onClick={() => {
                  setShopOpen(false);
                  setCurrencyOpen(false);
                  setLanguageOpen((open) => !open);
                }}
                className="flex items-center gap-1 bg-canvas text-[11px] uppercase tracking-[0.18em] text-ink-muted hover:text-ink"
              >
                {LOCALE_LABELS[language as AppLocale] ?? language}
                <span className="text-[9px]">{languageOpen ? '▴' : '▾'}</span>
              </button>
              <div
                className={`absolute right-0 top-full z-[100] min-w-36 pt-1 transition duration-150 ${
                  languageOpen
                    ? 'visible translate-y-0 opacity-100'
                    : 'invisible pointer-events-none -translate-y-1 opacity-0'
                }`}
              >
                <ul role="listbox" className="border border-line bg-canvas py-1">
                  {activeLocales.map((code) => (
                    <li key={code}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={code === language}
                        onClick={() => switchLanguage(code)}
                        className={`block w-full px-3 py-2 text-left text-[11px] uppercase tracking-[0.18em] hover:bg-sand/60 hover:text-ink ${
                          code === language ? 'text-ink' : 'text-ink-muted'
                        }`}
                      >
                        {LOCALE_LABELS[code]} · {LOCALE_NAMES[code]}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div ref={currencyRef} className="relative z-[90]">
              {!hasMounted ? (
                <span className="inline-block min-w-10" aria-hidden />
              ) : canChangeCurrency ? (
                <>
              <button
                type="button"
                aria-expanded={currencyOpen}
                aria-haspopup="listbox"
                onClick={() => {
                  setShopOpen(false);
                  setLanguageOpen(false);
                  setCurrencyOpen((open) => !open);
                }}
                className="flex items-center gap-1 bg-canvas text-[11px] uppercase tracking-[0.18em] text-ink-muted hover:text-ink"
              >
                {CURRENCIES.find((item) => item.code === currency)?.label ?? currency}
                <span className="text-[9px]">{currencyOpen ? '▴' : '▾'}</span>
              </button>
              <div
                className={`absolute right-0 top-full z-[100] min-w-28 pt-1 transition duration-150 ${
                  currencyOpen
                    ? 'visible translate-y-0 opacity-100'
                    : 'invisible pointer-events-none -translate-y-1 opacity-0'
                }`}
              >
                <ul role="listbox" className="border border-line bg-canvas py-1">
                  {CURRENCIES.map((item) => (
                    <li key={item.code}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={item.code === currency}
                        onClick={() => {
                          dispatch(setCurrency(item.code));
                          setCurrencyOpen(false);
                        }}
                        className={`block w-full px-3 py-2 text-left text-[11px] uppercase tracking-[0.18em] hover:bg-sand/60 hover:text-ink ${
                          item.code === currency ? 'text-ink' : 'text-ink-muted'
                        }`}
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
                </>
              ) : (
                <span className="text-[11px] uppercase tracking-[0.18em] text-ink">
                  {usdtOnly ? 'USDT' : currency}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 overflow-hidden px-4 py-4 lg:px-6">
        <Link href="/" className="font-display text-xl font-semibold tracking-tight text-ink">
          {logo}
        </Link>

        <nav className="hidden min-w-0 items-center gap-8 lg:flex">
          {navItems.map((item) =>
            isShopHref(item.href) ? (
              <div
                key={item.href}
                className="relative -my-4 py-4"
                onMouseEnter={openShop}
                onMouseLeave={closeShop}
              >
                <CmsLink
                  href={item.href}
                  openInNewTab={item.openInNewTab}
                  className={navClass(item.href)}
                  onMouseEnter={openShop}
                >
                  {item.label}
                </CmsLink>
              </div>
            ) : (
              <CmsLink
                key={item.href}
                href={item.href}
                openInNewTab={item.openInNewTab}
                className={navClass(item.href)}
                onMouseEnter={() => setShopOpen(false)}
              >
                {item.label}
              </CmsLink>
            ),
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-4">
          <form onSubmit={onSearch} className="hidden md:block">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.nav.search}
              className="w-52 border-b border-line bg-transparent py-1 text-sm outline-none placeholder:text-ink-muted focus:border-ink"
            />
          </form>
          <Link href="/cart" className="inline-flex items-center text-xs font-semibold uppercase tracking-[0.16em]">
            {copy.nav.cart}
            {cartCount > 0 ? <span className="ml-1 text-sage-dark">({cartCount})</span> : null}
          </Link>
          <HeaderAuthAction
            hasMounted={hasMounted}
            isAuthenticated={isAuthenticated}
            userName={user?.name}
            language={language}
            onLogout={() => void onLogout()}
          />
          <button
            type="button"
            className="lg:hidden"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={copy.nav.menu}
          >
            <span className="block h-px w-5 bg-ink" />
            <span className="mt-1.5 block h-px w-5 bg-ink" />
          </button>
        </div>
      </div>

      {hasShopNav ? (
        <div className="hidden lg:block" onMouseEnter={openShop} onMouseLeave={closeShop}>
          <MegaMenu
            open={shopOpen}
            categories={categories}
            language={language}
            onNavigate={() => setShopOpen(false)}
          />
        </div>
      ) : null}

      {mobileOpen ? (
        <div className="border-t border-line bg-canvas px-4 py-5 lg:hidden">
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
                <CmsLink
                  href={item.href}
                  openInNewTab={item.openInNewTab}
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 text-ink-muted"
                >
                  {item.label}
                </CmsLink>
                {isShopHref(item.href)
                  ? categories.map((category) => {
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
                    })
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

const authActionClass =
  'hidden text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted hover:text-ink md:block';

function HeaderAuthAction({
  hasMounted,
  isAuthenticated,
  userName,
  language,
  onLogout,
}: {
  hasMounted: boolean;
  isAuthenticated: boolean;
  userName?: string;
  language: Language;
  onLogout: () => void;
}) {
  const copy = t(language);
  if (!hasMounted || !isAuthenticated) {
    return (
      <Link href="/login" className={authActionClass}>
        {copy.nav.login}
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-4">
      <Link href="/account/quotations" className={authActionClass}>
        {copy.account.quotations}
      </Link>
      <button type="button" onClick={onLogout} className={authActionClass}>
        {userName?.split(' ')[0] ?? copy.nav.logout}
      </button>
    </div>
  );
}
