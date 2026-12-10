import { SERVER_API_BASE_URL } from '@/utils/constants';
import type { ApiSuccessResponse, CmsBlog, CmsPublicContent, Language } from '@/types';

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

export async function fetchCmsContent(language: Language = 'en') {
  const payload = await apiGet<ApiSuccessResponse<CmsPublicContent>>(
    `/cms/public?lang=${language}`,
    language,
  );
  return payload?.data ?? null;
}

export async function fetchBlogs(language: Language = 'en', limit = 12) {
  const payload = await apiGet<ApiSuccessResponse<CmsBlog[]>>(
    `/cms/blogs?lang=${language}&limit=${limit}`,
    language,
  );
  return payload?.data ?? [];
}

export async function fetchBlog(slug: string, language: Language = 'en') {
  const payload = await apiGet<ApiSuccessResponse<CmsBlog>>(
    `/cms/blogs/slug/${encodeURIComponent(slug)}?lang=${language}`,
    language,
  );
  return payload?.data ?? null;
}
