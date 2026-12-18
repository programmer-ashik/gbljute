import type { IconName } from '@/components/ui/Icon';

/**
 * Single source of truth for the admin menu.
 * The sidebar, breadcrumbs, browser tab title and "Jump to" search all read
 * from here, so a new page only needs to be added once (plus its <Route>).
 */
/** Public storefront address ("View website" links). Empty when not configured. */
export const publicSiteUrl =
  (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim().replace(/\/$/, '') || '';

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  /** Match the path exactly (no sub-pages). */
  end?: boolean;
  /** Extra words for the search box. */
  keywords?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: 'dashboard', end: true, keywords: 'home overview stats' }],
  },
  {
    label: 'Sales',
    items: [
      { to: '/quotations', label: 'Quotations', icon: 'clipboard', end: true, keywords: 'rfq boq quote request' },
      { to: '/orders', label: 'Orders', icon: 'truck', keywords: 'sales shipment' },
    ],
  },
  {
    label: 'Buyers',
    items: [
      { to: '/users', label: 'Customers', icon: 'users', keywords: 'buyers users accounts' },
      { to: '/carts', label: 'Carts & wishlists', icon: 'cart', keywords: 'abandoned follow up wishlist' },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { to: '/products', label: 'Products', icon: 'package', keywords: 'items sku stock' },
      { to: '/categories', label: 'Categories', icon: 'tag', keywords: 'families collections' },
      { to: '/reviews', label: 'Reviews', icon: 'star', keywords: 'ratings feedback' },
      { to: '/templates', label: 'Design templates', icon: 'palette', keywords: 'print artwork customization logo' },
    ],
  },
  {
    label: 'Documents',
    items: [
      { to: '/front-templates', label: 'Front templates', icon: 'layers', keywords: 'catalogue presentation upload pdf' },
      { to: '/book-view', label: 'Book view editor', icon: 'book', keywords: 'flipbook catalogue book' },
      { to: '/pdf-template', label: 'Catalogue PDF', icon: 'download', keywords: 'pdf template download catalogue' },
      { to: '/quotations/template', label: 'Quotation PDF', icon: 'fileText', keywords: 'quote pdf template' },
    ],
  },
  {
    label: 'Website',
    items: [
      { to: '/website', label: 'Logo & contact', icon: 'globe', end: true, keywords: 'site settings address phone email' },
      { to: '/website/nav', label: 'Navigation', icon: 'menu', keywords: 'menu links header footer' },
      { to: '/website/social', label: 'Social links', icon: 'link', keywords: 'instagram linkedin facebook' },
      { to: '/website/banners', label: 'Banners', icon: 'image', keywords: 'hero slider home' },
      { to: '/website/catalogue-rail', label: 'Catalogue rail', icon: 'panelLeft', keywords: 'home cards' },
      { to: '/website/blog', label: 'Blog', icon: 'newspaper', keywords: 'posts articles news' },
      { to: '/website/certificates', label: 'Certificates', icon: 'award', keywords: 'certifications compliance' },
      { to: '/website/partners', label: 'Partners', icon: 'handshake', keywords: 'logos clients' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { to: '/settings', label: 'General settings', icon: 'settings', keywords: 'account b2b b2c containers' },
      { to: '/import-cost', label: 'Import costs', icon: 'calculator', keywords: 'vat freight duty hs insurance landed' },
    ],
  },
];

export const allNavItems = navGroups.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })));

export const matchesNavPath = (pathname: string, item: Pick<NavItem, 'to' | 'end'>) =>
  pathname === item.to || (!item.end && item.to !== '/' && pathname.startsWith(`${item.to}/`));

/** Pages that are not in the menu but need a readable breadcrumb. */
const subPages: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /^\/products\/new$/, label: 'New product' },
  { pattern: /^\/products\/[^/]+\/edit$/, label: 'Edit product' },
  { pattern: /^\/products\/[^/]+$/, label: 'Product details' },
];

export interface RouteMeta {
  group?: string;
  item?: (typeof allNavItems)[number];
  /** Breadcrumb trail, last entry = current page. */
  crumbs: Array<{ label: string; to?: string }>;
  title: string;
}

export function getRouteMeta(pathname: string): RouteMeta {
  const path = pathname.replace(/\/+$/, '') || '/';
  // Longest matching menu entry wins (/quotations/template before /quotations).
  const item = [...allNavItems]
    .sort((a, b) => b.to.length - a.to.length)
    .find((entry) => matchesNavPath(path, entry));

  if (!item) return { crumbs: [{ label: 'Admin' }], title: 'Admin' };

  const sub = path !== item.to ? subPages.find((page) => page.pattern.test(path)) : undefined;
  const crumbs: RouteMeta['crumbs'] = [{ label: item.group }];
  if (sub) {
    crumbs.push({ label: item.label, to: item.to }, { label: sub.label });
  } else {
    crumbs.push({ label: item.label });
  }
  return { group: item.group, item, crumbs, title: sub?.label ?? item.label };
}
