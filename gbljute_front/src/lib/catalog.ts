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
      next: { revalidate: 60 },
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

const normalizeCatalogProduct = (product: Product): Product => {
  const record = product as Product & { id?: string };
  const id = String(record._id || record.id || '');
  const slugPath = record.slugPath || record.slug || '';
  const slug =
    record.slug ||
    (slugPath.includes('/') ? slugPath.slice(slugPath.lastIndexOf('/') + 1) : slugPath);
  return { ...record, _id: id, slug, slugPath: record.slugPath || slug };
};

export async function fetchProducts(
  params: ProductsQueryParams = {},
  language: Language = 'en',
) {
  const payload = await apiGet<ApiSuccessResponse<PaginatedResponse<Product>>>(
    `/products${toQuery({ ...params, lang: language })}`,
    language,
  );
  const result = payload?.data ?? { data: [], total: 0, page: 1, limit: params.limit ?? 12 };
  return { ...result, data: result.data.map(normalizeCatalogProduct) };
}

export async function fetchNewArrivals(language: Language = 'en', limit = 8) {
  const payload = await apiGet<ApiSuccessResponse<PaginatedResponse<Product>>>(
    `/products/new-arrivals?limit=${limit}&lang=${language}`,
    language,
  );
  return (payload?.data.data ?? []).map(normalizeCatalogProduct);
}

export async function fetchBestSellers(language: Language = 'en', limit = 8) {
  const payload = await apiGet<ApiSuccessResponse<PaginatedResponse<Product>>>(
    `/products/best-sellers?limit=${limit}&lang=${language}`,
    language,
  );
  return (payload?.data.data ?? []).map(normalizeCatalogProduct);
}

export async function fetchProduct(id: string, language: Language = 'en') {
  const payload = await apiGet<ApiSuccessResponse<Product>>(
    `/products/${id}?lang=${language}`,
    language,
  );
  return payload?.data ? normalizeCatalogProduct(payload.data) : null;
}

export async function fetchProductBySlug(slug: string, language: Language = 'en') {
  const payload = await apiGet<ApiSuccessResponse<Product>>(
    `/products/slug/${encodeURIComponent(slug)}?lang=${language}`,
    language,
  );
  if (payload?.data) return normalizeCatalogProduct(payload.data);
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
  return payload?.data ? normalizeCatalogProduct(payload.data) : null;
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
  const list = Array.isArray(data) ? data : data?.data ?? [];
  return list.map(normalizeCatalogProduct);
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
