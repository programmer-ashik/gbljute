import type { CmsContact, CmsNavItem, CmsPublicContent, Language } from '@/types';
import type { Dictionary } from '@/i18n/dictionary';

export function isShopHref(href: string) {
  const path = href.split('?')[0];
  return path === '/products' || path === '/categories';
}

export function fallbackNav(copy: Dictionary): CmsNavItem[] {
  return [
    { _id: 'home', label: copy.nav.home, href: '/' },
    { _id: 'shop', label: copy.nav.shop, href: '/categories' },
    { _id: 'wholesale', label: copy.nav.wholesale, href: '/wholesale' },
    { _id: 'blog', label: copy.nav.blog, href: '/blog' },
    { _id: 'contact', label: copy.nav.contact, href: '/contact' },
  ];
}

const CONTACT_FALLBACK_LABELS: Record<
  Language,
  {
    callUs: string;
    spain: string;
    email: string;
    visitBd: string;
    visitEs: string;
  }
> = {
  en: {
    callUs: 'Call Us',
    spain: 'Spain',
    email: 'Email',
    visitBd: 'Visit us in Bangladesh',
    visitEs: 'Visit Us in Spain',
  },
  es: {
    callUs: 'Llámanos',
    spain: 'España',
    email: 'Correo',
    visitBd: 'Visítanos en Bangladesh',
    visitEs: 'Visítanos en España',
  },
  nl: {
    callUs: 'Bel ons',
    spain: 'Spanje',
    email: 'E-mail',
    visitBd: 'Bezoek ons in Bangladesh',
    visitEs: 'Bezoek ons in Spanje',
  },
  de: {
    callUs: 'Anrufen',
    spain: 'Spanien',
    email: 'E-Mail',
    visitBd: 'Besuchen Sie uns in Bangladesch',
    visitEs: 'Besuchen Sie uns in Spanien',
  },
  ar: {
    callUs: 'اتصل بنا',
    spain: 'إسبانيا',
    email: 'البريد',
    visitBd: 'زورونا في بنغلاديش',
    visitEs: 'زورونا في إسبانيا',
  },
};

export function fallbackContact(
  language: Language,
  copy?: Dictionary,
): CmsContact {
  const labels = CONTACT_FALLBACK_LABELS[language] ?? CONTACT_FALLBACK_LABELS.en;
  return {
    phones: [
      {
        label: copy?.contact.callUs ?? labels.callUs,
        number: '+880 1932-220222',
        href: 'tel:+8801932220222',
      },
      { label: labels.spain, number: '+34 637 64 85 70', href: 'tel:+34637648570' },
      { label: 'WhatsApp', number: '+34 689 31 75 76', href: 'https://wa.me/34689317576' },
    ],
    emails: [
      {
        label: copy?.contact.email ?? labels.email,
        address: 'management@gbljute.com',
      },
    ],
    addresses: [
      {
        title: labels.visitBd,
        lines: '3/13 Humayun Road, Block B, Mohammadpur, Dhaka 1207',
      },
      {
        title: labels.visitEs,
        lines: 'C. de Galileo, 78 Chamberí, 28015 Madrid, Spain',
      },
    ],
  };
}

export function resolveContact(
  contact: CmsContact | undefined,
  language: Language,
  copy?: Dictionary,
): CmsContact {
  if (contact && (Array.isArray(contact.phones) || Array.isArray(contact.emails) || Array.isArray(contact.addresses))) {
    const safe = {
      phones: Array.isArray(contact.phones) ? contact.phones.filter(Boolean) : [],
      emails: Array.isArray(contact.emails) ? contact.emails.filter(Boolean) : [],
      addresses: Array.isArray(contact.addresses) ? contact.addresses.filter(Boolean) : [],
    };
    if (safe.phones.length || safe.emails.length || safe.addresses.length) return safe;
  }
  return fallbackContact(language, copy);
}

export function uniqueBy<T>(items: T[], keyFn: (item: T) => string): T[] {
  const seen = new Set<string>();
  return (Array.isArray(items) ? items : []).filter((item) => {
    const key = keyFn(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const normalizeNavHref = (href: string) => {
  const path = href.split('?')[0]?.trim() || '/';
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1);
  return path || '/';
};

/**
 * Build storefront nav for the active language.
 * Known routes always use the i18n dictionary so language toggles update instantly,
 * even when CMS only stored en/es labels or SSR CMS is stale.
 */
export function resolveNav(
  cms: CmsPublicContent | null | undefined,
  copy: Dictionary,
): CmsNavItem[] {
  const dictionaryNav = fallbackNav(copy);
  const dictionaryByHref = new Map(
    dictionaryNav.map((item) => [normalizeNavHref(item.href), item.label]),
  );

  const source = Array.isArray(cms?.nav) && cms.nav.length ? cms.nav.filter((item) => item && typeof item.href === 'string') : dictionaryNav;
  return uniqueBy(
    source.map((item) => {
      const hrefKey = normalizeNavHref(item.href);
      const href = hrefKey === '/products' ? '/categories' : item.href;
      return {
        ...item,
        href,
        label: dictionaryByHref.get(hrefKey) || dictionaryByHref.get(normalizeNavHref(href)) || item.label,
      };
    }),
    (item) => normalizeNavHref(item.href) || item._id,
  );
}
