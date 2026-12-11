import { CatalogImage } from "@/components/product/CatalogImage";
import { CatalogueFilters } from "@/components/catalogue/CatalogueFilters";
import { CatalogueQuickView } from "@/components/catalogue/CatalogueQuickView";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { catalogueFetch, type CatalogueResult } from "@/lib/familyCatalogue";
import { getRequestLanguage } from "@/lib/language";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "E-Catalogue | GBL Jute",
  description:
    "Explore our published jute and seagrass products by category, material and specification.",
};
type Search = Record<string, string | string[] | undefined>;
const keys = [
  "search",
  "category",
  "attribute",
  "value",
  "sort",
  "page",
  "material",
  "color",
  "shape",
  "weave",
  "minWidth",
  "maxWidth",
  "minWeight",
  "maxWeight",
  "minGsm",
  "maxGsm",
  "maxMoq",
  "maxLeadTime",
  "customizable",
  "available",
];
export default async function Catalogue({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const es = (await getRequestLanguage()) === "es";
  const input = await searchParams;
  const qs = new URLSearchParams();
  for (const key of keys)
    if (typeof input[key] === "string" && input[key]) qs.set(key, input[key]);
  const result = await catalogueFetch<CatalogueResult>("?" + qs);
  if (!result) throw new Error("Catalogue unavailable");
  if (
    result.canonicalCategory &&
    result.canonicalCategory !== qs.get("category")
  ) {
    qs.set("category", result.canonicalCategory);
    permanentRedirect("/catalogue?" + qs);
  }
  const href = (updates: Record<string, string>) => {
    const n = new URLSearchParams(qs);
    Object.entries(updates).forEach(([k, v]) =>
      v ? n.set(k, v) : n.delete(k),
    );
    return "/catalogue?" + n;
  };
  const families = result.categories.filter((c) => c.family === c.slug);
  const children = result.categories.filter(
    (c) => c.family && c.family !== c.slug,
  );
  return (
    <main className='min-h-screen bg-[#faf8f3] text-[#223b33]'>
      <header className='border-b border-[#d8d4c9] bg-[#e9e4d7] px-5 py-16 text-center'>
        <p className='mb-3 text-xs font-semibold uppercase tracking-[.24em]'>
          GBL Jute Company ·{" "}
          {es ? "Colección mayorista" : "Wholesale collection"}
        </p>
        <h1 className='font-display text-3xl sm:text-4xl md:text-6xl'>
          {es ? "Catálogo digital" : "The E-Catalogue"}
        </h1>
        <p className='mx-auto mt-5 max-w-2xl text-[#53645d]'>
          {es
            ? "Explore productos de yute y hierba marina. Cada ficha muestra únicamente datos disponibles de nuestros productos publicados."
            : "Explore our jute and seagrass collection. Every specification comes from our published product records."}
        </p>
        <div className='mt-7 flex flex-wrap justify-center gap-3'>
          <Link
            className='rounded-full bg-[#223b33] px-5 py-3 text-sm text-white'
            href='/catalogue/book'
          >
            {es ? "Ver catálogo digital" : "Open book view"}
          </Link>
          <a
            className='rounded-full border border-[#223b33] px-5 py-3 text-sm'
            href={
              "/api/v1/catalogue/export-pdf" +
              (qs.get("category")
                ? "?category=" + encodeURIComponent(qs.get("category")!)
                : "")
            }
          >
            {es ? "Descargar PDF" : "Download PDF"}
          </a>
          <a
            className='rounded-full border border-[#223b33] px-5 py-3 text-sm'
            href={
              "/api/v1/catalogue/qr.svg?target=" +
              (qs.get("category")
                ? "category&category=" + encodeURIComponent(qs.get("category")!)
                : "catalogue") +
              "&download=true"
            }
          >
            {es ? "Descargar QR" : "Download QR"}
          </a>
          <a
            className='rounded-full border border-[#223b33] px-5 py-3 text-sm'
            href={
              "/api/v1/catalogue/qr.svg?target=pdf" +
              (qs.get("category")
                ? "&category=" + encodeURIComponent(qs.get("category")!)
                : "") +
              "&download=true"
            }
          >
            {es ? "QR del PDF" : "PDF QR"}
          </a>
        </div>
      </header>
      <div className='mx-auto max-w-7xl px-5 py-10'>
        <div className='mb-8 flex flex-wrap items-start justify-between gap-3'>
          <nav
            aria-label={es ? "Familias de productos" : "Product families"}
            className='flex flex-wrap gap-2'
          >
            <Link
              href={href({ category: "", page: "" })}
              className={
                "rounded-full border px-4 py-2 text-sm " +
                (!qs.get("category")
                  ? "bg-[#223b33] text-white"
                  : "border-[#d8d4c9]")
              }
            >
              {es ? "Todos" : "All products"}
            </Link>
            {families.map((c) => (
              <Link
                key={c.slug}
                href={href({ category: c.slug, page: "" })}
                className={
                  "rounded-full border px-4 py-2 text-sm " +
                  (qs.get("category") === c.slug
                    ? "bg-[#223b33] text-white"
                    : "border-[#d8d4c9]")
                }
              >
                {c.name}{" "}
                <span className='opacity-70'>
                  ({result.familyCounts?.[c.slug] ?? 0})
                </span>
              </Link>
            ))}
          </nav>
          <CatalogueFilters query={qs.toString()} result={result} es={es} />
        </div>
        {children.filter((c) => c.family === qs.get("category")).length > 0 && (
          <nav
            aria-label={es ? "Subcategorías" : "Subcategories"}
            className='mb-7 flex flex-wrap gap-2'
          >
            {children
              .filter((c) => c.family === qs.get("category"))
              .map((c) => (
                <Link
                  className='rounded border border-[#d8d4c9] px-3 py-2 text-sm'
                  href={href({ category: c.slug, page: "" })}
                  key={c.slug}
                >
                  {c.name}
                </Link>
              ))}
          </nav>
        )}
        <section>
          <div className='mb-5 flex flex-wrap items-center justify-between gap-3'>
            <p aria-live='polite' className='text-sm'>
              {result.total} {es ? "productos" : "products"}
            </p>
          </div>
          {result.data.length ? (
            <div className='grid gap-5 sm:grid-cols-2 xl:grid-cols-3'>
              {result.data.map((p) => (
                <article
                  key={p.id}
                  className='overflow-hidden rounded-xl border border-[#e1ded5] bg-white shadow-sm transition hover:shadow-md'
                >
                  <div className='aspect-square bg-[#f1eee7]'>
                    {p.image ? (
                      <CatalogImage
                        src={p.image}
                        width={640}
                        height={640}
                        alt={p.name}
                        className='h-full w-full object-cover'
                      />
                    ) : (
                      <div className='flex h-full items-center justify-center text-sm text-[#66776d]'>
                        {es ? "Imagen no disponible" : "Image unavailable"}
                      </div>
                    )}
                  </div>
                  <div className='p-5'>
                    <p className='text-xs uppercase tracking-widest text-[#708077]'>
                      {families.find((c) => c.slug === p.family)?.name ??
                        p.category}
                    </p>
                    <h2 className='mt-2 font-display text-xl'>{p.name}</h2>
                    <p className='mt-2 text-sm text-[#607168]'>{p.materials}</p>
                    {p.variants[0] && (
                      <p className='mt-2 text-xs'>
                        SKU {p.variants[0].sku}
                        {p.moq ? ` · MOQ ${p.moq}` : ""}
                      </p>
                    )}
                    <div className='mt-5 flex flex-wrap items-center gap-2'>
                      {p.variants[0] && (
                        <Link
                          className='inline-flex items-center justify-center rounded-full bg-[#223b33] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#345347] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#223b33]'
                          href={
                            "/catalogue/variants/" +
                            encodeURIComponent(p.variants[0].sku)
                          }
                        >
                          {es ? "Ver detalles" : "View details"}{" "}
                          <span aria-hidden='true' className='ml-2'>
                            ↗
                          </span>
                        </Link>
                      )}
                      <CatalogueQuickView product={p} es={es} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className='rounded-xl border border-[#d8d4c9] bg-white px-8 py-16 text-center'>
              <h2 className='font-display text-2xl'>
                {es
                  ? "No hay productos publicados"
                  : "No published products found"}
              </h2>
              <p className='mt-2 text-sm text-[#607168]'>
                {es
                  ? "Pruebe otra categoría o cambie los filtros."
                  : "Try another category or adjust your filters."}
              </p>
            </div>
          )}
          <nav
            className='mt-8 flex justify-center gap-4'
            aria-label={es ? "Páginas" : "Pages"}
          >
            {result.page > 1 && (
              <Link
                className='rounded border px-4 py-2'
                href={href({ page: String(result.page - 1) })}
              >
                {es ? "Anterior" : "Previous"}
              </Link>
            )}
            <span className='p-2'>
              {result.page} /{" "}
              {Math.max(1, Math.ceil(result.total / result.limit))}
            </span>
            {result.page * result.limit < result.total && (
              <Link
                className='rounded border px-4 py-2'
                href={href({ page: String(result.page + 1) })}
              >
                {es ? "Siguiente" : "Next"}
              </Link>
            )}
          </nav>
        </section>
      </div>
    </main>
  );
}
