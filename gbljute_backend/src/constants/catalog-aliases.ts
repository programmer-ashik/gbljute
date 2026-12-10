/**
 * Friendly category codes used in QR links and marketer URLs (`?cat=rugs`)
 * mapped to the real slugs in the category tree. Anything not listed here is
 * treated as a real category slug or id, so new categories created in the
 * admin panel work without touching this file.
 */
export const CATALOG_CATEGORY_ALIASES: Record<string, string> = {
  bags: "jute-bags",
  rugs: "jute-area-rugs",
  rug: "jute-area-rugs",
  "jute-home-decor": "home-lifestyle-decor",
  "home-decor": "home-lifestyle-decor",
};

export const resolveCatalogCategoryAlias = (value: string): string => {
  let key = value.trim();
  try {
    key = decodeURIComponent(key);
  } catch {
    /* keep the raw value when the URL encoding is malformed */
  }
  key = key.toLowerCase();
  return CATALOG_CATEGORY_ALIASES[key] ?? key;
};

/** Hard caps so a single request can never build an unbounded catalogue. */
export const CATALOG_LIMITS = {
  listMax: 60,
  bookMaxItems: 400,
  pdfMaxItems: 600,
  compareMin: 2,
  compareMax: 4,
} as const;
