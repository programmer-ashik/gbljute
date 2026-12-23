import { SERVER_API_BASE_URL } from '@/utils/constants';
import type {
  ApiSuccessResponse,
  Category,
  Language,
  PaginatedResponse,
  Product,
  ProductsQueryParams,
} from '@/types';

async function apiGet<T>(path: string, language: Language): Promise<T | null> {
  try {
    const response = await fetch(`${SERVER_API_BASE_URL}${path}`, {
      headers: {
        Accept: 'application/json',
        'x-language': language,
      },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

const toQuery = (params: ProductsQueryParams = {}): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.category) searchParams.set('category', params.category);
  if (params.subcategory) searchParams.set('subcategory', params.subcategory);
  if (params.search) searchParams.set('search', params.search);
  if (params.minPrice != null) searchParams.set('minPrice', String(params.minPrice));
  if (params.maxPrice != null) searchParams.set('maxPrice', String(params.maxPrice));
  if (params.discountActive) searchParams.set('discountActive', 'true');
  if (params.isCustomizable) searchParams.set('isCustomizable', 'true');
  if (params.lang) searchParams.set('lang', params.lang);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

const object = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
const string = (value: unknown): string => typeof value === 'string' ? value : '';
const number = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const optionalNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;
const rows = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((item) => object(item) !== null) as Record<string, unknown>[] : [];

const normalizeCatalogProduct = (value: unknown): Product | null => {
  const record = object(value);
  if (!record) return null;
  const id = string(record._id) || string(record.id);
  if (!id) return null;
  const slugPath = string(record.slugPath) || string(record.slug);
  const slug = string(record.slug) || slugPath.split('/').at(-1) || '';
  const variants = rows(record.variants).map((variant) => ({
    ...variant,
    sku: string(variant.sku),
    color: string(variant.color),
    size: string(variant.size),
    stock: number(variant.stock),
    // Missing under the price lock: keep it missing, never 0.
    price: optionalNumber(variant.price),
    images: Array.isArray(variant.images) ? variant.images.filter(Boolean) : [],
  }));
  const colorGalleries = rows(record.colorGalleries).map((gallery) => ({
    ...gallery,
    color: string(gallery.color),
    images: Array.isArray(gallery.images) ? gallery.images.filter(Boolean) : [],
  }));
  const customization = object(record.customization);
  const seo = object(record.seo);
  return {
    ...record,
    _id: id,
    name: string(record.name),
    description: string(record.description),
    slug,
    slugPath: slugPath || slug,
    sku: string(record.sku),
    basePrice: optionalNumber(record.basePrice),
    stock: number(record.stock),
    variants,
    images: Array.isArray(record.images) ? record.images.filter(Boolean) : [],
    colorGalleries,
    volumeTiers: record.volumeTiers == null ? undefined : rows(record.volumeTiers).map((tier) => ({
      minQty: number(tier.minQty, 1),
      maxQty: tier.maxQty == null ? null : number(tier.maxQty),
      discountPct: number(tier.discountPct),
      unitPrice: tier.unitPrice == null ? null : number(tier.unitPrice),
    })),
    customization: customization ? {
      ...customization,
      enabled: customization.enabled === true,
      moq: number(customization.moq, 1),
      brandedSurcharge: optionalNumber(customization.brandedSurcharge),
      sides: rows(customization.sides).map((side) => ({
        ...side, key: string(side.key), extraPrice: optionalNumber(side.extraPrice),
      })),
    } : undefined,
    seo: seo ? { ...seo, canonicalUrl: string(seo.canonicalUrl) } : undefined,
    averageRating: number(record.averageRating),
    totalReviews: number(record.totalReviews),
  } as Product;
};

const normalizeProducts = (value: unknown): Product[] =>
  Array.isArray(value) ? value.map(normalizeCatalogProduct).filter((item): item is Product => item !== null) : [];

export async function fetchProducts(
  params: ProductsQueryParams = {},
  language: Language = 'en',
) {
  const payload = await apiGet<ApiSuccessResponse<PaginatedResponse<Product>>>(
    `/products${toQuery({ ...params, lang: language })}`,
    language,
  );
  const result = object(payload?.data);
  return {
    data: normalizeProducts(result?.data),
    total: number(result?.total),
    page: number(result?.page, 1),
    limit: number(result?.limit, params.limit ?? 12),
  };
}

export async function fetchNewArrivals(language: Language = 'en', limit = 8) {
  const payload = await apiGet<ApiSuccessResponse<PaginatedResponse<Product>>>(
    `/products/new-arrivals?limit=${limit}&lang=${language}`,
    language,
  );
  return normalizeProducts(payload?.data?.data);
}

export async function fetchBestSellers(language: Language = 'en', limit = 8) {
  const payload = await apiGet<ApiSuccessResponse<PaginatedResponse<Product>>>(
    `/products/best-sellers?limit=${limit}&lang=${language}`,
    language,
  );
  return normalizeProducts(payload?.data?.data);
}

export async function fetchProduct(id: string, language: Language = 'en') {
  const payload = await apiGet<ApiSuccessResponse<Product>>(
    `/products/${id}?lang=${language}`,
    language,
  );
  return normalizeCatalogProduct(payload?.data);
}

export async function fetchProductBySlug(slug: string, language: Language = 'en') {
  const payload = await apiGet<ApiSuccessResponse<Product>>(
    `/products/slug/${encodeURIComponent(slug)}?lang=${language}`,
    language,
  );
  const product = normalizeCatalogProduct(payload?.data);
  if (product) return product;
  return fetchProduct(slug, language);
}

export async function resolveProductFromSlug(
  segments: string[],
  language: Language = 'en',
) {
  const decoded = segments
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    })
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (!decoded.length) return null;
  const path = decoded.join('/');
  const leaf = decoded[decoded.length - 1] ?? '';
  if (!leaf) return null;
  if (decoded.length > 1) {
    return (
      (await fetchProductByPath(path, language)) ??
      (await fetchProductBySlug(leaf, language)) ??
      (await fetchProduct(path, language))
    );
  }
  return fetchProductBySlug(leaf, language);
}

export async function fetchProductByPath(slugPath: string, language: Language = 'en') {
  const payload = await apiGet<ApiSuccessResponse<Product>>(
    `/products/by-path?path=${encodeURIComponent(slugPath)}&lang=${language}`,
    language,
  );
  return normalizeCatalogProduct(payload?.data);
}

export async function fetchProductIds(limit = 100) {
  const result = await fetchProducts({ limit, page: 1 }, 'en');
  return result.data.map((product) => product._id);
}

export async function fetchProductPaths(limit = 100) {
  const result = await fetchProducts({ limit, page: 1 }, 'en');
  return result.data.map((product) => ({
    id: product._id,
    slug: product.slug,
    slugPath: product.slugPath || product.slug,
  }));
}

export async function fetchRelatedProducts(
  id: string,
  language: Language = 'en',
  limit = 8,
) {
  const payload = await apiGet<ApiSuccessResponse<Product[] | PaginatedResponse<Product>>>(
    `/products/${id}/related?limit=${limit}&lang=${language}`,
    language,
  );
  const data = payload?.data;
  const list = Array.isArray(data) ? data : object(data)?.data;
  return normalizeProducts(list);
}

export async function fetchCategoryTree(language: Language = 'en') {
  const payload = await apiGet<ApiSuccessResponse<Category[]>>(
    `/categories/tree?lang=${language}`,
    language,
  );
  return payload?.data ?? [];
}

export async function fetchSubCategories(id: string, language: Language = 'en') {
  const payload = await apiGet<ApiSuccessResponse<Category[]>>(
    `/categories/${id}/sub-categories?lang=${language}`,
    language,
  );
  return payload?.data ?? [];
}
