'use client';

import Link from 'next/link';
import { useAppSelector } from '@/store';
import { useGetBlogsQuery } from '@/services/api';
import { t } from '@/i18n/dictionary';
import { LOCALE_INTL } from '@/i18n/locales';
import type { CmsBlog } from '@/types';

export function BlogListPage({ posts: initialPosts }: { posts: CmsBlog[] }) {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data } = useGetBlogsQuery({ lang: language });
  const posts = data?.data ?? initialPosts;
  const dateLocale = LOCALE_INTL[language] ?? 'en-GB';

  return (
    <section className="mx-auto max-w-7xl px-6 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">{copy.nav.blog}</p>
      <h1 className="mt-3 font-display text-4xl font-semibold">{copy.blog.title}</h1>

      {posts.length === 0 ? (
        <p className="mt-10 text-sm text-ink-muted">{copy.blog.empty}</p>
      ) : (
        <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <article key={post._id} className="border border-line">
              {post.image ? (
                <Link href={`/blog/${post.slug}`} className="block overflow-hidden">
                  <img src={post.image} alt={post.title} className="h-52 w-full object-cover" />
                </Link>
              ) : null}
              <div className="px-5 py-5">
                {post.publishedAt ? (
                  <p className="text-[11px] uppercase tracking-[0.16em] text-ink-muted">
                    {new Date(post.publishedAt).toLocaleDateString(dateLocale, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </p>
                ) : null}
                <h2 className="mt-2 font-display text-2xl font-semibold">
                  <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                </h2>
                {post.excerpt ? (
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-muted">
                    {post.excerpt}
                  </p>
                ) : null}
                <Link
                  href={`/blog/${post.slug}`}
                  className="mt-4 inline-block text-xs uppercase tracking-[0.18em] text-sage-dark"
                >
                  {copy.home.readMore}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
