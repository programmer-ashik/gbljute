import type { PreferredLanguage } from './user.types';

export interface BilingualTranslation {
  name: string;
  description?: string;
}

export interface CategoryTranslation {
  name: string;
  description: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  effectiveAttributeDefinitions?: import("./variantField.types").VariantFieldDefinition[];
  attributeDefinitions?: import("./variantField.types").VariantFieldDefinition[];
  parentCategory?: string | null;
  icon?: string;
  image?: string;
  images?: string[];
  translations: {
    en: CategoryTranslation;
    es?: CategoryTranslation;
    nl?: CategoryTranslation;
    de?: CategoryTranslation;
    ar?: CategoryTranslation;
  };
  isActive: boolean;
  sortOrder: number;
  isCoreFamily?: boolean;
  productCount?: number;
  subCategoryCount?: number;
  deletedAt?: string | null;
  deletedBy?: string | null;
  restoredAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryTreeNode extends Category {
  children?: CategoryTreeNode[];
  depth?: number;
}

export interface CreateCategoryRequest {
  name: string;
  slug?: string;
  description?: string;
  attributeDefinitions?: import("./variantField.types").VariantFieldDefinition[];
  parentCategory?: string | null;
  icon?: string;
  image?: string;
  images?: string[];
  translations: {
    en: BilingualTranslation;
    es?: BilingualTranslation;
    nl?: BilingualTranslation;
    de?: BilingualTranslation;
    ar?: BilingualTranslation;
  };
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpdateCategoryRequest {
  name?: string;
  slug?: string;
  description?: string;
  attributeDefinitions?: import("./variantField.types").VariantFieldDefinition[];
  parentCategory?: string | null;
  icon?: string;
  image?: string;
  images?: string[];
  translations?: {
    en?: BilingualTranslation;
    es?: BilingualTranslation;
    nl?: BilingualTranslation;
    de?: BilingualTranslation;
    ar?: BilingualTranslation;
  };
  isActive?: boolean;
  sortOrder?: number;
}

export interface CategoriesQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  parentCategory?: string;
  parentOnly?: boolean;
  includeDeleted?: boolean;
  includeInactive?: boolean;
  lang?: PreferredLanguage;
}

export interface ToggleCategoryStatusRequest {
  status: boolean;
}

export interface BulkToggleCategoriesRequest {
  ids: string[];
  status: boolean;
}

export interface BulkDeleteCategoriesRequest {
  ids: string[];
  reassignTo?: string;
  forceDelete?: boolean;
}

export interface BulkRestoreCategoriesRequest {
  ids: string[];
}

export interface DeleteCategoryRequest {
  forceDelete?: boolean;
  reassignTo?: string;
}

export interface ToggleCategoryStatusResponse {
  success: true;
  data: Category;
  warning?: string | null;
  affectedChildren?: number;
}

export interface BulkMutationResultItem {
  id: string;
  success: boolean;
  warning?: string | null;
  affectedChildren?: number;
  error?: string;
}

export interface BulkMutationResponse {
  matched: number;
  succeeded: number;
  failed: number;
  results: BulkMutationResultItem[];
}

export type BulkToggleCategoriesResponse = BulkMutationResponse;
export type BulkToggleResultItem = BulkMutationResultItem;

export interface CategoryStats {
  categoryId: string;
  productCount: number;
  activeProductCount: number;
  subCategoryCount: number;
  activeSubCategoryCount: number;
  name?: string;
  slug?: string;
  isActive?: boolean;
  deletedAt?: string | null;
}

export interface CategoryDashboardStats {
  total: number;
  active: number;
  inactive: number;
  deleted: number;
  parentCategories: number;
  subCategories: number;
}

export interface CategoryAnalyticsItem {
  _id: string;
  name: string;
  slug?: string;
  productCount: number;
  isActive: boolean;
}
