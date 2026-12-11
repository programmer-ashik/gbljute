import { Model, FilterQuery, UpdateQuery, Types } from "mongoose";
import { ICategory, ICategoryModel } from "../models/category.model.js";
import { PreferredLanguage } from "../models/user.model.js";
import { Product } from "../models/product.model.js";

export interface CategoryQueryOptions {
  sort?: Record<string, 1 | -1>;
  limit?: number;
  skip?: number;
}

export interface CategoryTreeNode extends Record<string, unknown> {
  _id: unknown;
  name: string;
  children: CategoryTreeNode[];
}

const notDeleted: FilterQuery<ICategory> = { deletedAt: null };

const toObjectId = (id: string) => new Types.ObjectId(id);

const buildNestedTree = (
  categories: ICategory[],
  parentId: string | null = null,
): CategoryTreeNode[] =>
  categories
    .filter((category) => {
      const currentParent = category.parentCategory
        ? String(category.parentCategory)
        : null;
      return currentParent === parentId;
    })
    .map((category) => {
      const id = String(category._id);
      const children = buildNestedTree(categories, id);
      return {
        ...(category as unknown as Record<string, unknown>),
        _id: category._id,
        name: category.name,
        children,
        subCategoryCount: children.length,
      };
    });

export class CategoryRepository {
  constructor(private model: Model<ICategory>) {}

  async findBySlug(slug: string): Promise<ICategory | null> {
    const normalized = decodeURIComponent(slug).trim().toLowerCase();
    return this.findOne({ $or: [{ slug: normalized }, { previousSlugs: normalized }] });
  }

  async findByIdOrSlug(idOrSlug: string): Promise<ICategory | null> {
    if (/^[0-9a-fA-F]{24}$/.test(idOrSlug)) {
      return this.findById(idOrSlug);
    }
    return this.findBySlug(idOrSlug);
  }

  async findById(id: string): Promise<ICategory | null> {
    return this.model.findById(id).lean() as unknown as Promise<ICategory | null>;
  }

  async findOne(filter: FilterQuery<ICategory>): Promise<ICategory | null> {
    return this.model
      .findOne(filter)
      .lean() as unknown as Promise<ICategory | null>;
  }

  async findAll(
    filter: FilterQuery<ICategory> = {},
    options: CategoryQueryOptions = {},
  ): Promise<ICategory[]> {
    const query = this.model.find(filter);
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.skip) query.skip(options.skip);
    return query.lean() as unknown as Promise<ICategory[]>;
  }

  async findActive(
    filter: FilterQuery<ICategory> = {},
    options: CategoryQueryOptions = {},
  ): Promise<ICategory[]> {
    return this.findAll(
      { ...filter, isActive: true, ...notDeleted },
      options,
    );
  }

  async findInactive(
    filter: FilterQuery<ICategory> = {},
    options: CategoryQueryOptions = {},
  ): Promise<ICategory[]> {
    return this.findAll(
      { ...filter, isActive: false, ...notDeleted },
      options,
    );
  }

  async findAllWithDeleted(
    filter: FilterQuery<ICategory> = {},
    options: CategoryQueryOptions = {},
  ): Promise<ICategory[]> {
    return this.findAll(filter, options);
  }

  async findCategoryTree(
    language: PreferredLanguage = "en",
  ): Promise<CategoryTreeNode[]> {
    const categories = await this.findActive(
      {},
      { sort: { sortOrder: 1, name: 1 } },
    );

    const tree = buildNestedTree(categories, null);

    const localize = (nodes: CategoryTreeNode[]): CategoryTreeNode[] =>
      nodes.map((node) => {
        const translations = node.translations as
          | Partial<Record<string, { name?: string }>>
          | undefined;
        const localizedName =
          translations?.[language]?.name?.trim() ||
          translations?.en?.name?.trim() ||
          node.name;
        return {
          ...node,
          name: localizedName,
          localizedName,
          // Keep the full translation map so the storefront can switch languages
          // client-side without waiting for another tree fetch.
          translations,
          children: localize(node.children),
        };
      });

    return localize(tree);
  }

  async findParentCategories(
    filter: FilterQuery<ICategory> = {},
    options: CategoryQueryOptions = {},
  ): Promise<ICategory[]> {
    return this.findActive(
      { ...filter, parentCategory: null },
      { sort: { sortOrder: 1 }, ...options },
    );
  }

  async findDescendantIds(parentId: string): Promise<string[]> {
    const ids: string[] = [];
    const queue = [parentId];
    const seen = new Set(queue);

    while (queue.length > 0) {
      const current = queue.shift() as string;
      const children = await this.findAll({
        parentCategory: current,
        ...notDeleted,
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

  async findSubCategories(
    parentId: string,
    filter: FilterQuery<ICategory> = {},
    options: CategoryQueryOptions = {},
  ): Promise<ICategory[]> {
    return this.findActive(
      { ...filter, parentCategory: parentId },
      { sort: { sortOrder: 1 }, ...options },
    );
  }

  async create(data: Partial<ICategory>): Promise<ICategory> {
    const doc = await this.model.create(data);
    return doc.toObject() as ICategory;
  }

  async update(
    id: string,
    data: UpdateQuery<ICategory>,
  ): Promise<ICategory | null> {
    return this.model
      .findByIdAndUpdate(id, data, { new: true })
      .lean() as unknown as Promise<ICategory | null>;
  }

  async updateMany(
    filter: FilterQuery<ICategory>,
    data: UpdateQuery<ICategory>,
  ) {
    return this.model.updateMany(filter, data);
  }

  async delete(id: string): Promise<ICategory | null> {
    return this.model
      .findByIdAndDelete(id)
      .lean() as unknown as Promise<ICategory | null>;
  }

  async count(filter: FilterQuery<ICategory> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async exists(filter: FilterQuery<ICategory>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }

  async toggleStatus(id: string, status: boolean): Promise<ICategory | null> {
    return this.update(id, { isActive: status });
  }

  async bulkToggleStatus(ids: string[], status: boolean) {
    return this.model.updateMany(
      { _id: { $in: ids.map(toObjectId) } },
      { $set: { isActive: status } },
    );
  }

  async getCategoryWithChildren(id: string) {
    const category = await this.findById(id);
    if (!category) {
      return null;
    }

    const children = await this.findAll(
      { parentCategory: id, ...notDeleted },
      { sort: { sortOrder: 1 } },
    );

    return { ...category, children };
  }

  async getCategoryStats(id: string) {
    const [subCategoryCount, activeSubCategoryCount, productCount, activeProductCount] =
      await Promise.all([
        this.count({ parentCategory: id, ...notDeleted }),
        this.count({ parentCategory: id, isActive: true, ...notDeleted }),
        Product.countDocuments({
          $or: [{ category: id }, { subcategory: id }, { secondaryCategoryIds: id }],
        }),
        Product.countDocuments({
          $or: [{ category: id }, { subcategory: id }, { secondaryCategoryIds: id }],
          isActive: true,
        }),
      ]);

    return {
      categoryId: id,
      subCategoryCount,
      activeSubCategoryCount,
      productCount,
      activeProductCount,
    };
  }

  async getCategoryTree(): Promise<unknown[]> {
    return (this.model as ICategoryModel).getCategoryTree();
  }
}
