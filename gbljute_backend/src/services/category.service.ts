import { catalogueTaxonomy } from "./family-catalogue.service.js";
import { families } from "../constants/product-families.js";
import { FilterQuery } from "mongoose";
import { CategoryRepository, CategoryTreeNode } from "../repositories/category.repository.js";
import { ProductRepository } from "../repositories/product.repository.js";
import { ApiError } from "../utils/api-error.js";
import { ICategory, type ICategoryTranslations } from "../models/category.model.js";
import { PreferredLanguage } from "../models/user.model.js";
import { getLocalizedField, Translatable } from "../utils/language.util.js";
import { slugify } from "../utils/slug.js";
import { SUPPORTED_LOCALES } from "../constants/locales.js";
import {
  expandFromEnglish,
  withDeferredTranslations,
} from "./translation.service.js";
import { destroyRemovedCloudinaryUrls } from "./upload.service.js";
import { triggerCategoryTranslationJob } from "../jobs/category-translation.job.js";

const buildCategoryTranslations = async (
  data: Partial<ICategory>,
  existing?: ICategory["translations"],
): Promise<ICategoryTranslations> => {
  const enName =
    data.translations?.en?.name?.trim() ||
    data.name?.trim() ||
    existing?.en?.name?.trim() ||
    "";
  const enDescription =
    data.translations?.en?.description?.trim() ||
    data.description?.trim() ||
    existing?.en?.description?.trim() ||
    "";

  const nameMap = await expandFromEnglish(
    { en: enName, es: data.translations?.es?.name, nl: data.translations?.nl?.name, de: data.translations?.de?.name, ar: data.translations?.ar?.name },
    {
      en: existing?.en?.name,
      es: existing?.es?.name,
      nl: existing?.nl?.name,
      de: existing?.de?.name,
      ar: existing?.ar?.name,
    },
  );
  const descriptionMap = await expandFromEnglish(
    {
      en: enDescription,
      es: data.translations?.es?.description,
      nl: data.translations?.nl?.description,
      de: data.translations?.de?.description,
      ar: data.translations?.ar?.description,
    },
    {
      en: existing?.en?.description,
      es: existing?.es?.description,
      nl: existing?.nl?.description,
      de: existing?.de?.description,
      ar: existing?.ar?.description,
    },
  );

  const translations = {} as ICategoryTranslations;
  for (const locale of SUPPORTED_LOCALES) {
    translations[locale] = {
      name: nameMap[locale] || "",
      description: descriptionMap[locale] || "",
    };
  }
  return translations;
};

export interface CategoryListQuery {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  parentCategory?: string | null;
  parentOnly?: boolean;
  includeDeleted?: boolean;
  includeInactive?: boolean;
}

export interface CategoryWriteOptions {
  forceDelete?: boolean;
  reassignTo?: string;
}

const localizeTree = (
  nodes: CategoryTreeNode[],
  language: PreferredLanguage,
  productCounts: Map<string, number>,
  taxonomy: Map<string, Awaited<ReturnType<typeof catalogueTaxonomy>>[number]>,
  staff: boolean,
): unknown[] =>
  nodes.map((node) => {
    const localized = getLocalizedField(node as Translatable, language);
    const id = String(node._id);
    const children = Array.isArray(node.children)
      ? localizeTree(node.children, language, productCounts, taxonomy, staff)
      : [];
    const entry = taxonomy.get(id);
    return {
      ...localized,
      familySlug: entry?.family,
      isCoreFamily: Boolean(entry?.family && entry.family === entry.row.slug),
      attributeDefinitions: entry?.row.attributeDefinitions?.filter(field => staff || field.buyerVisible),
      effectiveAttributeDefinitions: entry?.fields.filter(field => staff || field.buyerVisible),
      productCount: productCounts.get(id) ?? 0,
      subCategoryCount: children.length,
      children,
    };
  });

export class CategoryService {
  constructor(
    private categoryRepo: CategoryRepository,
    private productRepo: ProductRepository,
  ) {}

  async createCategory(data: Partial<ICategory>) {
    if (data.images !== undefined) data.image = data.images[0] ?? "";
    else if (data.image) data.images = [data.image];
    this.validateTranslations(data.translations, true);

    const name = data.name || data.translations?.en?.name;
    if (!name) {
      throw new ApiError(400, "Category name is required", "NAME_REQUIRED");
    }

    const translations = await withDeferredTranslations(() =>
      buildCategoryTranslations(data),
    );
    const slug = await this.ensureUniqueSlug(data.slug || slugify(name));

    if (data.parentCategory) {
      await this.assertParentIsAssignable(String(data.parentCategory));
    }

    const category = await this.categoryRepo.create({
      ...data,
      name: translations.en.name || name,
      slug,
      description: translations.en.description || data.description || "",
      translations,
      translationPending: true,
      translationRetryAt: new Date(),
    });
    triggerCategoryTranslationJob();
    return category;
  }

  async getCategoryById(
    idOrSlug: string,
    language: PreferredLanguage = "en",
    options: { includeDeleted?: boolean } = {},
  ) {
    const category = await this.requireCategory(idOrSlug, options);
    if (!category.isActive && !options.includeDeleted) {
      throw new ApiError(404, "Category not found", "CATEGORY_NOT_FOUND");
    }
    const localized = getLocalizedField(category, language);
    const stats = await this.categoryRepo.getCategoryStats(String(category._id));
    const activeProductCount = (await this.getProductCountMap()).get(String(category._id)) ?? 0;
    return { ...localized, ...stats, activeProductCount };
  }

  async getAllCategories(
    query: CategoryListQuery = {},
    language: PreferredLanguage = "en",
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const filter = this.buildListFilter(query);

    if (query.search) {
      const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(escaped, "i");
      filter.$or = [
        { name: rx },
        { slug: rx },
        { "translations.en.name": rx },
        { "translations.es.name": rx },
        { "translations.nl.name": rx },
        { "translations.de.name": rx },
        { "translations.ar.name": rx },
      ];
    }

    const [categories, total] = await Promise.all([
      this.categoryRepo.findAll(filter, {
        sort: { sortOrder: 1, name: 1 },
        skip,
        limit,
      }),
      this.categoryRepo.count(filter),
    ]);

    const productCounts = await this.getProductCountMap();

    return {
      data: categories.map((category) => ({
        ...getLocalizedField(category, language),
        productCount: productCounts.get(String(category._id)) ?? 0,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 0,
    };
  }

  async updateCategory(id: string, data: Partial<ICategory>) {
    const existing = await this.requireCategory(id);
    if (data.images !== undefined) data.image = data.images[0] ?? "";
    else if (data.image !== undefined) data.images = data.image ? [data.image] : [];

    if (data.translations || data.name || data.description !== undefined) {
      this.validateTranslations(data.translations, false);
      data.translations = await withDeferredTranslations(() =>
        buildCategoryTranslations(data, existing.translations),
      );
      data.name = data.translations.en.name || data.name || existing.name;
      data.description =
        data.translations.en.description ||
        data.description ||
        existing.description ||
        "";
      data.translationPending = true;
      data.translationRetryAt = new Date();
      data.translationLeaseUntil = undefined;
    }

    if (data.slug || data.name) {
      const slugSource = data.slug || (families.some(f => f.slug === existing.slug) ? existing.slug : slugify(data.name || existing.name));
      data.slug = await this.ensureUniqueSlug(slugSource, id);
      if (data.slug !== existing.slug) {
        if (families.some(f => f.slug === existing.slug)) throw new ApiError(400, "Canonical family slug is permanent");
        data.previousSlugs = [...new Set([...(existing.previousSlugs ?? []), existing.slug])];
      }
    }

    if (data.parentCategory !== undefined) {
      if (data.parentCategory) {
        await this.validateParentChild(String(data.parentCategory), id);
      } else {
        data.parentCategory = null;
      }
    }

    const category = await this.categoryRepo.update(id, data);
    if (!category) {
      throw new ApiError(404, "Category not found", "NOT_FOUND");
    }
    if (data.image !== undefined || data.images !== undefined) {
      await destroyRemovedCloudinaryUrls(
        [existing.image, ...(existing.images ?? [])],
        [category.image, ...(category.images ?? [])],
      );
    }
    if (category.translationPending) triggerCategoryTranslationJob();
    return category;
  }

  async toggleCategoryStatus(id: string, status: boolean) {
    const category = await this.requireCategory(id);

    if (status) {
      await this.assertCanActivate(category);
      const updated = await this.categoryRepo.toggleStatus(id, true);
      return {
        category: updated,
        warning: null,
        affectedChildren: 0,
      };
    }

    return this.toggleParentStatus(id, false);
  }

  async toggleParentStatus(parentId: string, status: boolean) {
    const category = await this.requireCategory(parentId);

    if (status) {
      await this.assertCanActivate(category);
      const updated = await this.categoryRepo.toggleStatus(parentId, true);
      return {
        category: updated,
        warning:
          "Parent category activated. Sub-categories were not auto-activated.",
        affectedChildren: 0,
      };
    }

    const childIds = await this.getAllChildIds(parentId);
    const ids = [parentId, ...childIds];
    await this.categoryRepo.bulkToggleStatus(ids, false);
    const updated = await this.categoryRepo.findById(parentId);

    const warning =
      childIds.length > 0
        ? `Parent category deactivated. ${childIds.length} sub-categor${
            childIds.length === 1 ? "y was" : "ies were"
          } also deactivated.`
        : null;

    return {
      category: updated,
      warning,
      affectedChildren: childIds.length,
      affectedChildIds: childIds,
    };
  }

  async softDeleteCategory(
    id: string,
    userId: string,
    options: CategoryWriteOptions = {},
  ) {
    await this.requireCategory(id);
    await this.assertDeletable(id, options);

    const category = await this.categoryRepo.update(id, {
      isActive: false,
      deletedAt: new Date(),
      deletedBy: userId,
    });

    if (!category) {
      throw new ApiError(404, "Category not found", "NOT_FOUND");
    }

    return category;
  }

  async restoreCategory(id: string, _userId: string) {
    const category = await this.requireCategory(id, { includeDeleted: true });

    if (!category.deletedAt) {
      throw new ApiError(400, "Category is not deleted", "NOT_DELETED");
    }

    if (category.parentCategory) {
      const parent = await this.categoryRepo.findById(
        String(category.parentCategory),
      );
      if (!parent || parent.deletedAt || !parent.isActive) {
        throw new ApiError(
          400,
          "Cannot restore a category whose parent is inactive or deleted",
          "PARENT_INACTIVE",
        );
      }
    }

    const restored = await this.categoryRepo.update(id, {
      isActive: true,
      deletedAt: null,
      deletedBy: null,
      restoredAt: new Date(),
    });

    if (!restored) {
      throw new ApiError(404, "Category not found", "NOT_FOUND");
    }

    return restored;
  }

  async permanentDeleteCategory(
    id: string,
    options: CategoryWriteOptions = {},
  ) {
    await this.requireCategory(id, { includeDeleted: true });

    const childCount = await this.categoryRepo.count({ parentCategory: id });
    if (childCount > 0 && !options.forceDelete) {
      throw new ApiError(
        400,
        "Cannot permanently delete a category that has sub-categories",
        "HAS_CHILDREN",
        { subCategoryCount: childCount },
      );
    }

    const productCount = await this.productRepo.countByCategory(id);
    if (productCount > 0) {
      if (options.reassignTo) {
        await this.reassignProducts(id, options.reassignTo);
      } else {
        throw new ApiError(
          409,
          "Category has products. Reassign them before permanent deletion.",
          "CATEGORY_HAS_PRODUCTS",
          { productCount, reassignRequired: true },
        );
      }
    }

    const removedImages: string[] = [];
    if (options.forceDelete && childCount > 0) {
      const childIds = await this.getAllChildIds(id);
      for (const childId of childIds.reverse()) {
        const child = await this.categoryRepo.delete(childId);
        if (child?.image) removedImages.push(child.image);
        removedImages.push(...(child?.images ?? []));
      }
    }

    const category = await this.categoryRepo.delete(id);
    if (!category) {
      throw new ApiError(404, "Category not found", "NOT_FOUND");
    }
    if (category.image) removedImages.push(category.image);
    removedImages.push(...(category.images ?? []));
    await destroyRemovedCloudinaryUrls(removedImages, []);

    return category;
  }

  async getCategoryTree(language: PreferredLanguage = "en", staff = false) {
    const tree = await this.categoryRepo.findCategoryTree(language);
    const productCounts = await this.getProductCountMap();
    const entries = await catalogueTaxonomy();
    return localizeTree(tree, language, productCounts, new Map(entries.map(e => [String(e.row._id), e])), staff);
  }

  async getSubCategories(
    parentIdOrSlug: string,
    language: PreferredLanguage = "en",
    options: { includeInactive?: boolean } = {},
  ) {
    const parentId = await this.resolveCategoryId(parentIdOrSlug, {
      requireActive: !options.includeInactive,
    });
    const children = await this.categoryRepo.findSubCategories(parentId);
    const productCounts = await this.getProductCountMap();

    return children.map((category) => ({
      ...getLocalizedField(category, language),
      productCount: productCounts.get(String(category._id)) ?? 0,
    }));
  }

  async getAllChildIds(parentId: string): Promise<string[]> {
    const ids: string[] = [];
    const queue = [parentId];
    const seen = new Set(queue);

    while (queue.length > 0) {
      const current = queue.shift() as string;
      const children = await this.categoryRepo.findAll({
        parentCategory: current,
        deletedAt: null,
      });

      for (const child of children) {
        const childId = String(child._id);
        if (seen.has(childId)) continue;
        seen.add(childId);
        ids.push(childId);
        queue.push(childId);
      }
    }

    return ids;
  }

  async validateParentChild(parentId: string, childId: string) {
    if (parentId === childId) {
      throw new ApiError(
        400,
        "A category cannot be its own parent",
        "CIRCULAR_REFERENCE",
      );
    }

    await this.assertParentIsAssignable(parentId);

    const descendantIds = await this.getAllChildIds(childId);
    if (descendantIds.includes(parentId)) {
      throw new ApiError(
        400,
        "Circular parent-child reference is not allowed",
        "CIRCULAR_REFERENCE",
      );
    }
  }

  async bulkToggleStatus(ids: string[], status: boolean) {
    const uniqueIds = [...new Set(ids)];
    const categories = await Promise.all(
      uniqueIds.map(async (id) => ({
        id,
        category: await this.categoryRepo.findById(id),
      })),
    );

    const orderedIds = categories
      .slice()
      .sort((a, b) => {
        const aParent = a.category?.parentCategory ? 1 : 0;
        const bParent = b.category?.parentCategory ? 1 : 0;
        return status ? aParent - bParent : bParent - aParent;
      })
      .map((item) => item.id);

    const results: {
      id: string;
      success: boolean;
      warning?: string | null;
      affectedChildren?: number;
      error?: string;
    }[] = [];

    for (const id of orderedIds) {
      try {
        const result = await this.toggleCategoryStatus(id, status);
        results.push({
          id,
          success: true,
          warning: result.warning,
          affectedChildren: result.affectedChildren,
        });
      } catch (error) {
        results.push({
          id,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return {
      matched: uniqueIds.length,
      succeeded: results.filter((item) => item.success).length,
      failed: results.filter((item) => !item.success).length,
      results,
    };
  }

  async bulkDelete(ids: string[], userId: string, options: CategoryWriteOptions = {}) {
    const uniqueIds = [...new Set(ids)];
    const results: { id: string; success: boolean; error?: string }[] = [];

    for (const id of uniqueIds) {
      try {
        await this.softDeleteCategory(id, userId, options);
        results.push({ id, success: true });
      } catch (error) {
        results.push({
          id,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return {
      matched: uniqueIds.length,
      succeeded: results.filter((item) => item.success).length,
      failed: results.filter((item) => !item.success).length,
      results,
    };
  }

  async bulkRestore(ids: string[], userId: string) {
    const uniqueIds = [...new Set(ids)];
    const results: { id: string; success: boolean; error?: string }[] = [];

    for (const id of uniqueIds) {
      try {
        await this.restoreCategory(id, userId);
        results.push({ id, success: true });
      } catch (error) {
        results.push({
          id,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return {
      matched: uniqueIds.length,
      succeeded: results.filter((item) => item.success).length,
      failed: results.filter((item) => !item.success).length,
      results,
    };
  }

  async getCategoryStats(idOrSlug: string) {
    const category = await this.requireCategory(idOrSlug);
    const stats = await this.categoryRepo.getCategoryStats(String(category._id));
    return {
      ...stats,
      activeProductCount: (await this.getProductCountMap()).get(String(category._id)) ?? 0,
      name: category.name,
      slug: category.slug,
      isActive: category.isActive,
      deletedAt: category.deletedAt ?? null,
    };
  }

  async getDashboardStats() {
    const [total, active, inactive, deleted, parentCategories] = await Promise.all([
      this.categoryRepo.count({ deletedAt: null }),
      this.categoryRepo.count({ isActive: true, deletedAt: null }),
      this.categoryRepo.count({ isActive: false, deletedAt: null }),
      this.categoryRepo.count({ deletedAt: { $ne: null } }),
      this.categoryRepo.count({ parentCategory: null, deletedAt: null }),
    ]);

    return {
      total,
      active,
      inactive,
      deleted,
      parentCategories,
      subCategories: total - parentCategories,
    };
  }

  async getCategoryAnalytics(language: PreferredLanguage = "en") {
    const counts = await this.productRepo.getProductCountsByCategory();
    const categories = await this.categoryRepo.findAllWithDeleted({});
    const categoryMap = new Map(
      categories.map((category) => [String(category._id), category]),
    );

    return counts
      .map((item) => {
        const category = categoryMap.get(String(item._id));
        if (!category) {
          return null;
        }
        return {
          ...getLocalizedField(category, language),
          productCount: item.productCount,
        };
      })
      .filter((item) => item !== null);
  }

  async getDeletedCategories(
    query: { page?: number; limit?: number } = {},
    language: PreferredLanguage = "en",
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const filter: FilterQuery<ICategory> = { deletedAt: { $ne: null } };

    const [categories, total] = await Promise.all([
      this.categoryRepo.findAllWithDeleted(filter, {
        sort: { deletedAt: -1 },
        skip,
        limit,
      }),
      this.categoryRepo.count(filter),
    ]);

    return {
      data: categories.map((category) => getLocalizedField(category, language)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 0,
    };
  }

  private async requireCategory(
    idOrSlug: string,
    options: { includeDeleted?: boolean } = {},
  ) {
    const category = await this.categoryRepo.findByIdOrSlug(idOrSlug);
    if (!category || (!options.includeDeleted && category.deletedAt)) {
      throw new ApiError(404, "Category not found", "CATEGORY_NOT_FOUND");
    }
    return category;
  }

  private async resolveCategoryId(
    idOrSlug: string,
    options: { includeDeleted?: boolean; requireActive?: boolean } = {},
  ) {
    const category = await this.requireCategory(idOrSlug, options);
    if (options.requireActive && !category.isActive) {
      throw new ApiError(404, "Category not found", "CATEGORY_NOT_FOUND");
    }
    return String(category._id);
  }

  private async ensureUniqueSlug(slug: string, excludeId?: string) {
    const normalized = slugify(slug);
    if (!normalized) {
      throw new ApiError(400, "Invalid category slug", "INVALID_SLUG");
    }

    let candidate = normalized;
    let suffix = 1;

    while (
      await this.categoryRepo.exists({
        $or: [{ slug: candidate }, { previousSlugs: candidate }],
        ...(excludeId ? { _id: { $ne: excludeId } } : {}),
      })
    ) {
      candidate = `${normalized}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  private validateTranslations(
    translations: ICategory["translations"] | undefined,
    required: boolean,
  ) {
    if (!translations) {
      if (required) {
        throw new ApiError(
          400,
          "English translation is required",
          "TRANSLATIONS_REQUIRED",
        );
      }
      return;
    }

    const enName = translations.en?.name?.trim();

    if (required && !enName) {
      throw new ApiError(
        400,
        "English translation name is required",
        "TRANSLATIONS_REQUIRED",
      );
    }

    if (!required && translations.en && !enName) {
      throw new ApiError(400, "English translation name is required", "TRANSLATIONS_REQUIRED");
    }
  }

  private async assertParentIsAssignable(parentId: string) {
    const parent = await this.categoryRepo.findById(parentId);
    if (!parent || parent.deletedAt) {
      throw new ApiError(400, "Parent category not found", "PARENT_NOT_FOUND");
    }
    if (!parent.isActive) {
      throw new ApiError(
        400,
        "Cannot assign to an inactive parent category",
        "PARENT_INACTIVE",
      );
    }
  }

  private async assertCanActivate(category: ICategory) {
    if (!category.parentCategory) {
      return;
    }

    const parent = await this.categoryRepo.findById(
      String(category.parentCategory),
    );
    if (!parent || parent.deletedAt || !parent.isActive) {
      throw new ApiError(
        400,
        "Cannot activate a category if its parent is inactive",
        "PARENT_INACTIVE",
      );
    }
  }

  private async assertDeletable(id: string, options: CategoryWriteOptions) {
    const activeChildren = await this.categoryRepo.findActive({
      parentCategory: id,
    });
    if (activeChildren.length > 0) {
      throw new ApiError(
        400,
        "Cannot delete a category that has active sub-categories",
        "HAS_ACTIVE_CHILDREN",
        { subCategoryCount: activeChildren.length },
      );
    }

    const activeProductCount = await this.productRepo.countByCategory(id, {
      isActive: true,
    });

    if (activeProductCount === 0) {
      return;
    }

    if (options.reassignTo) {
      await this.reassignProducts(id, options.reassignTo);
      return;
    }

    throw new ApiError(
      409,
      "Category has active products. Reassign them before deletion.",
      "CATEGORY_HAS_PRODUCTS",
      {
        productCount: activeProductCount,
        reassignRequired: true,
      },
    );
  }

  private async reassignProducts(fromId: string, toId: string) {
    if (fromId === toId) {
      throw new ApiError(
        400,
        "Cannot reassign products to the same category",
        "INVALID_REASSIGN",
      );
    }

    const target = await this.categoryRepo.findById(toId);
    if (!target || target.deletedAt || !target.isActive) {
      throw new ApiError(
        400,
        "Reassign target category must exist and be active",
        "INVALID_REASSIGN",
      );
    }

    await this.productRepo.reassignCategory(fromId, toId);
  }

  private async getProductCountMap() {
    const counts = await this.productRepo.getProductCountsByCategory();
    return new Map(counts.map((item) => [String(item._id), item.productCount]));
  }

  private buildListFilter(query: CategoryListQuery): FilterQuery<ICategory> {
    const filter: FilterQuery<ICategory> = {};

    if (query.includeDeleted) {
      return {
        ...filter,
        ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
        ...(query.parentOnly ? { parentCategory: null } : {}),
        ...(query.parentCategory !== undefined
          ? { parentCategory: query.parentCategory }
          : {}),
      };
    }

    filter.deletedAt = null;

    if (query.isActive !== undefined) {
      filter.isActive = query.isActive;
    } else if (!query.includeInactive) {
      filter.isActive = true;
    }

    if (query.parentOnly) {
      filter.parentCategory = null;
    } else if (query.parentCategory !== undefined) {
      filter.parentCategory = query.parentCategory;
    }

    return filter;
  }
}
