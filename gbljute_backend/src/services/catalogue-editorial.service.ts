import { AppSettings, defaultCatalogueSettings, type ICatalogueSettings } from '../models/settings.model.js';
import { Category } from '../models/category.model.js';
import { readCatalogue } from './family-catalogue.service.js';
import type { SupportedLocale } from '../constants/locales.js';
import { ApiError } from '../utils/api-error.js';

export async function readEditorialConfig(): Promise<ICatalogueSettings> {
  const row = await AppSettings.findOne({ key: 'default' }).select('catalogueSettings cataloguePdfTemplate').lean();
  const defaults = defaultCatalogueSettings();
  const current = row?.catalogueSettings;
  if (!current && row?.cataloguePdfTemplate) {
    defaults.cover.mainTitle = row.cataloguePdfTemplate.coverTitle || defaults.cover.mainTitle;
    defaults.cover.subtitle = row.cataloguePdfTemplate.coverSubtitle || defaults.cover.subtitle;
    defaults.contactPage.title = row.cataloguePdfTemplate.backTitle || defaults.contactPage.title;
    defaults.contactPage.subtitle = row.cataloguePdfTemplate.backText || defaults.contactPage.subtitle;
  }
  return {
    cover: { ...defaults.cover, ...current?.cover },
    overview: { blocks: current?.overview?.blocks ?? defaults.overview.blocks },
    reader: { ...defaults.reader, ...current?.reader, overviewImage: current?.reader?.overviewImage ?? current?.overview?.blocks?.[0]?.image ?? "" },
    contactPage: { ...defaults.contactPage, ...current?.contactPage },
  };
}

export async function updateEditorialConfig(value: ICatalogueSettings, userId?: string) {
  await AppSettings.findOneAndUpdate({ key: 'default' }, { $set: { catalogueSettings: value, ...(userId ? { updatedBy: userId } : {}) } }, { upsert: true, new: true, runValidators: true });
  return readEditorialConfig();
}

export async function readEditorialPages(language: SupportedLocale, category?: string) {
  const config = await readEditorialConfig();
  const query = { sort: 'name' as const, page: 1, limit: 60, ...(category ? { category } : {}) };
  const first = await readCatalogue(query, language);
  if (category && !first.categories.some(row => row.slug === category)) throw new ApiError(404, 'Category not found');
  const catalogueProducts = [...first.data];
  for (let page = 2; page <= Math.ceil(first.total / 60); page++) {
    const next = await readCatalogue({ ...query, page }, language, undefined, false);
    catalogueProducts.push(...next.data);
  }
  const rows = await Category.find({ isActive: true, deletedAt: null }).select('slug name description image heroSection sortOrder translations parentCategory').lean();
  const byId = new Map(rows.map(row => [String(row._id), row]));
  const bySlug = new Map(rows.map(row => [row.slug, row]));
  const rootSlugFor = (slug?: string) => {
    let node = slug ? bySlug.get(slug) : undefined;
    const seen = new Set<string>();
    while (node?.parentCategory && !seen.has(String(node._id))) {
      seen.add(String(node._id));
      node = byId.get(String(node.parentCategory));
    }
    return node && !node.parentCategory ? node.slug : undefined;
  };
  const products = catalogueProducts.map(product => ({ ...product, bookCategory: rootSlugFor(product.category) ?? product.family ?? product.category }));
  const usedRoots = new Set(products.map(product => product.bookCategory).filter((slug): slug is string => Boolean(slug)));
  const categories = rows.filter(row => !row.parentCategory && usedRoots.has(row.slug)).map(row => ({
    _id: String(row._id), slug: row.slug, name: row.translations?.[language]?.name || row.name,
    description: row.translations?.[language]?.description || row.description || '', image: row.image || '',
    heroSection: row.heroSection ? { title: row.heroSection.title ?? '', subtitle: row.heroSection.subtitle ?? '', description: row.heroSection.description ?? '', imageUrl: row.heroSection.imageUrl || row.image || '', enabled: row.heroSection.enabled !== false } : { title: row.name, subtitle: '', description: row.description || '', imageUrl: row.image || '', enabled: true },
    sortOrder: row.sortOrder ?? 0,
  })).sort((a,b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  if (category) {
    config.overview.blocks = [];
  }
  return { config, categories, products, total: first.total };
}
