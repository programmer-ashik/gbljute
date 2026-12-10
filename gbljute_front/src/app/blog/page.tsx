import type { Metadata } from 'next';
import { BlogListPage } from '@/views/BlogListPage';
import { fetchBlogs } from '@/lib/cms';
import { getRequestLanguage } from '@/lib/language';
import { t } from '@/i18n/dictionary';
import { SITE_URL } from '@/utils/constants';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  const copy = t(language);
  return {
    title: copy.blog.title,
    description: copy.home.blogTitle,
    alternates: { canonical: `${SITE_URL}/blog` },
  };
}

export default async function Page() {
  const language = await getRequestLanguage();
  const posts = await fetchBlogs(language, 24);
  return <BlogListPage posts={posts} />;
}
