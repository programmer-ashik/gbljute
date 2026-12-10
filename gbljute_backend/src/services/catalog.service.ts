import type { ICategory } from "../models/category.model.js";
import type { IQuotationPdfTemplate } from "../models/settings.model.js";
import type { SupportedLocale } from "../constants/locales.js";
import type {
  CatalogBook,
  CatalogBookSection,
  CatalogBranding,
  CatalogCategoryRef,
  CatalogCategorySummary,
  CatalogItem,
} from "../types/catalog.types.js";
import type { CatalogEventType } from "../models/catalog-event.model.js";
import type { ListCatalogQuery } from "../validations/catalog.validation.js";
import { CatalogRepository } from "../repositories/catalog.repository.js";
import { CategoryRepository } from "../repositories/category.repository.js";
import { settingsService } from "./settings.service.js";
import { cacheGet, cacheSet } from "../config/redis.js";
import { ApiError } from "../utils/api-error.js";
import { categoryRefFrom, toCatalogItem } from "../utils/catalog-item.js";
import {
  CATALOG_LIMITS,
  resolveCatalogCategoryAlias,
} from "../constants/catalog-aliases.js";

interface CategoryScope {
  category: ICategory;
  ids: string[];
}

export class CatalogService {
  constructor(
    private repo: CatalogRepository,
    private categoryRepo: CategoryRepository,
  ) {}

  /** Resolves a slug / id / friendly alias (`rugs`) to a category and all its descendants. */
  private async scope(value?: string): Promise<CategoryScope | null> {
    if (!value) return null;
    const category = await this.categoryRepo.findByIdOrSlug(
      resolveCatalogCategoryAlias(value),
    );
    if (!category || !category.isActive || category.deletedAt) return null;
    const descendants = await this.categoryRepo.findDescendantIds(String(category._id));
    return { category, ids: [String(category._id), ...descendants] };
  }

  async branding(): Promise<CatalogBranding> {
    const settings = await settingsService.get();
    const template = settings.quotationPdfTemplate as
      | Partial<IQuotationPdfTemplate>
      | undefined;
    return {
      companyName: template?.companyName?.trim() || "GBL Jute",
      logoUrl: template?.logoUrl?.trim() ?? "",
      website: template?.website?.trim() ?? "",
      email: template?.email?.trim() ?? "",
      phone: template?.phone?.trim() ?? "",
      address: template?.address?.trim() ?? "",
    };
  }

  async list(query: ListCatalogQuery, language: SupportedLocale) {
    const { page, limit } = query;
    const scope = await this.scope(query.category);
    if (query.category && !scope) {
      return { data: [] as CatalogItem[], total: 0, page, limit, category: null };
    }
    const { data, total } = await this.repo.list(
      {
        categoryIds: scope?.ids,
        search: query.search,
        b2bOnly: true,
        customizable: query.customizable,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        maxMoq: query.maxMoq,
        language,
      },
      query.sort,
      (page - 1) * limit,
      limit,
    );
    return {
      data: data.map((product) => toCatalogItem(product, language)),
      total,
      page,
      limit,
      category: scope ? categoryRefFrom(scope.category, language) : null,
    };
  }

  /** Top-level categories with product counts, for the catalogue tabs. */
  async categories(language: SupportedLocale): Promise<CatalogCategorySummary[]> {
    const cacheKey = `catalog:categories:${language}`;
    const cached = await cacheGet<CatalogCategorySummary[]>(cacheKey);
    if (cached) return cached;

    const countFor = async (id: string): Promise<number> => {
      const descendants = await this.categoryRepo.findDescendantIds(id);
      return this.repo.count({
        categoryIds: [id, ...descendants],
        b2bOnly: true,
        language,
      });
    };

    const roots = await this.categoryRepo.findParentCategories();
    const summaries = await Promise.all(
      roots.map(async (root): Promise<CatalogCategorySummary> => {
        const rootId = String(root._id);
        const children = await this.categoryRepo.findSubCategories(rootId);
        const childSummaries = await Promise.all(
          children.map(async (child) => ({
            id: String(child._id),
            slug: child.slug,
            name: categoryRefFrom(child, language)?.name ?? child.name,
            count: await countFor(String(child._id)),
          })),
        );
        return {
          id: rootId,
          slug: root.slug,
          name: categoryRefFrom(root, language)?.name ?? root.name,
          image: root.image || undefined,
          count: await countFor(rootId),
          children: childSummaries.filter((child) => child.count > 0),
        };
      }),
    );

    const result = summaries.filter((item) => item.count > 0);
    await cacheSet(cacheKey, result, 300);
    return result;
  }

  /**
   * Whole catalogue (or one category) grouped into sections, ready to be laid
   * out as book pages on the client or rendered into a PDF on the server.
   */
  async book(
    query: { category?: string },
    language: SupportedLocale,
    maxItems: number = CATALOG_LIMITS.bookMaxItems,
  ): Promise<CatalogBook> {
    const scope = await this.scope(query.category);
    if (query.category && !scope) {
      throw new ApiError(404, "Category not found", "CATEGORY_NOT_FOUND");
    }

    const [{ data, total }, categories, branding] = await Promise.all([
      this.repo.list(
        { categoryIds: scope?.ids, b2bOnly: true, language },
        "name",
        0,
        maxItems,
      ),
      this.categoryRepo.findActive({}, { sort: { sortOrder: 1, name: 1 } }),
      this.branding(),
    ]);

    const byId = new Map(categories.map((item) => [String(item._id), item]));
    const rootOf = (id: string): ICategory | undefined => {
      let current = byId.get(id);
      const seen = new Set<string>();
      while (current?.parentCategory) {
        const parentId = String(current.parentCategory);
        const parent = byId.get(parentId);
        if (!parent || seen.has(parentId)) break;
        seen.add(parentId);
        current = parent;
      }
      return current;
    };

    const sections = new Map<string, CatalogBookSection & { order: number }>();
    for (const product of data) {
      const item = toCatalogItem(product, language);
      const root = rootOf(item.category?.id ?? "");
      const ref: CatalogCategoryRef & { image?: string } = root
        ? {
            id: String(root._id),
            slug: root.slug,
            name: categoryRefFrom(root, language)?.name ?? root.name,
            image: root.image || undefined,
          }
        : (item.category ?? { id: "other", slug: "other", name: "Other" });
      const existing = sections.get(ref.id);
      if (existing) {
        existing.items.push(item);
      } else {
        sections.set(ref.id, { category: ref, items: [item], order: root?.sortOrder ?? 999 });
      }
    }

    return {
      category: scope ? categoryRefFrom(scope.category, language) : null,
      language,
      generatedAt: new Date().toISOString(),
      totalItems: data.length,
      truncated: total > data.length,
      branding,
      sections: [...sections.values()]
        .sort((a, b) => a.order - b.order || a.category.name.localeCompare(b.category.name))
        .map(({ category, items }) => ({ category, items })),
    };
  }

  /** Fingerprint used to cache generated PDFs until the catalogue changes. */
  async stamp(query: { category?: string }, language: SupportedLocale): Promise<string> {
    const scope = await this.scope(query.category);
    return this.repo.stamp({ categoryIds: scope?.ids, b2bOnly: true, language });
  }

  async compare(ids: string[], language: SupportedLocale): Promise<CatalogItem[]> {
    const { data } = await this.repo.list(
      { ids, language },
      "name",
      0,
      CATALOG_LIMITS.compareMax,
    );
    const items = data.map((product) => toCatalogItem(product, language));
    // Keep the order the buyer picked the products in.
    return ids
      .map((id) => items.find((item) => item.id === id))
      .filter((item): item is CatalogItem => Boolean(item));
  }

  async item(idOrSlug: string, language: SupportedLocale): Promise<CatalogItem> {
    const product = await this.repo.findByIdOrSlug(decodeURIComponent(idOrSlug).trim());
    if (!product) throw new ApiError(404, "Product not found", "NOT_FOUND");
    return toCatalogItem(product, language);
  }

  async track(input: {
    type: CatalogEventType;
    qr?: string;
    mkt?: string;
    category?: string;
    productId?: string;
    visitorId: string;
    language: SupportedLocale;
  }): Promise<void> {
    await this.repo.recordEvent({
      type: input.type,
      qr: input.qr,
      mkt: input.mkt,
      category: input.category
        ? resolveCatalogCategoryAlias(input.category).slice(0, 200)
        : undefined,
      product: input.productId,
      visitorId: input.visitorId,
      language: input.language,
    });
  }

  async analytics(days: number) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return this.repo.analytics(since);
  }
}
