import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">404</p>
      <h1 className="mt-3 font-display text-4xl">Page not found</h1>
      <Link href="/products" className="mt-8 inline-block text-sm underline">
        Continue shopping
      </Link>
    </section>
  );
}
