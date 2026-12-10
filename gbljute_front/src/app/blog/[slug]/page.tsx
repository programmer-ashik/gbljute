import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogPostPage } from '@/views/BlogPostPage';
import { fetchBlog, fetchBlogs } from '@/lib/cms';
import { getRequestLanguage } from '@/lib/language';
import { t } from '@/i18n/dictionary';
import { SITE_URL } from '@/utils/constants';

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  const posts = await fetchBlogs('en', 50);
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);
  const language = await getRequestLanguage();
  const post = await fetchBlog(slug, language);
  if (!post) {
    return { title: t(language).blog.title };
  }
  return {
    title: post.title,
    description: post.excerpt || post.title,
    alternates: { canonical: `${SITE_URL}/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.excerpt || post.title,
      url: `${SITE_URL}/blog/${post.slug}`,
      images: post.image ? [{ url: post.image, alt: post.title }] : undefined,
    },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);
  const language = await getRequestLanguage();
  const post = await fetchBlog(slug, language);
  if (!post) notFound();
  return <BlogPostPage post={post} />;
}
