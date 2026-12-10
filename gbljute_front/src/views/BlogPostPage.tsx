'use client';

import Link from 'next/link';
import { useAppSelector } from '@/store';
import { useGetBlogBySlugQuery } from '@/services/api';
import { t } from '@/i18n/dictionary';
import { LOCALE_INTL } from '@/i18n/locales';
import type { CmsBlog } from '@/types';

export function BlogPostPage({ post: initialPost }: { post: CmsBlog }) {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data } = useGetBlogBySlugQuery({
    slug: initialPost.slug,
    lang: language,
  });
  const post = data?.data ?? initialPost;
  const dateLocale = LOCALE_INTL[language] ?? 'en-GB';

  return (
    <article className="mx-auto max-w-3xl px-6 py-16">
      <Link
        href="/blog"
        className="text-xs uppercase tracking-[0.18em] text-ink-muted hover:text-ink"
      >
        {copy.blog.back}
      </Link>
      {post.publishedAt ? (
        <p className="mt-6 text-[11px] uppercase tracking-[0.16em] text-ink-muted">
          {new Date(post.publishedAt).toLocaleDateString(dateLocale, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </p>
      ) : null}
      <h1 className="mt-3 font-display text-4xl font-semibold leading-tight">{post.title}</h1>
      {post.excerpt ? (
        <p className="mt-4 text-base leading-7 text-ink-muted">{post.excerpt}</p>
      ) : null}
      {post.image ? (
        <img src={post.image} alt={post.title} className="mt-8 w-full object-cover" />
      ) : null}
      {post.body ? (
        <div className="mt-8 whitespace-pre-line text-sm leading-7 text-ink">{post.body}</div>
      ) : null}
    </article>
  );
}
