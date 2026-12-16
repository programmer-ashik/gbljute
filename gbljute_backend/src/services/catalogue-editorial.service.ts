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
  const products = [...first.data];
  for (let page = 2; page <= Math.ceil(first.total / 60); page++) {
    const next = await readCatalogue({ ...query, page }, language, undefined, false);
    products.push(...next.data);
  }
  const productIds = [...new Set(products.map(product => product.category).filter((slug): slug is string => Boolean(slug)))];
  const familySlugs = first.categories.filter(row => row.family === row.slug).map(row => row.slug);
  const requestedSlugs = category ? [category] : familySlugs;
  const parentRows = category ? [] : await Category.find({ parentCategory: null, isActive: true, deletedAt: null }).select('slug name description image heroSection sortOrder translations parentCategory').lean();
  const allCategorySlugs = [...new Set([...productIds, ...requestedSlugs, ...parentRows.map(row => row.slug)])];
  const rows = await Category.find({ slug: { $in: allCategorySlugs }, isActive: true, deletedAt: null }).select('slug name description image heroSection sortOrder translations parentCategory').lean();
  const bySlug = new Map(rows.map(row => [row.slug, row]));
  const categoryRefs = first.categories.filter(row => productIds.includes(row.slug));
  const familyOrder = new Map(first.categories.filter(row => row.family === row.slug).map((row, index) => [row.slug, index]));
  const categories = categoryRefs.map(row => {
    const db = bySlug.get(row.slug);
    return { _id: String(db?._id || ''), slug: row.slug, name: db?.name || row.name, description: db?.translations?.[language]?.description || db?.description || '', image: db?.image || '',
      heroSection: db?.heroSection ? { title: db.heroSection.title || db.name || row.name, subtitle: db.heroSection.subtitle || '', description: db.heroSection.description || db.description || '', imageUrl: db.heroSection.imageUrl || db.image || '', enabled: db.heroSection.enabled !== false } : { title: db?.name || row.name, subtitle: '', description: db?.description || '', imageUrl: db?.image || '', enabled: true },
      family: row.family, sortOrder: db?.sortOrder ?? 0 };
  }).sort((a,b) => (familyOrder.get(a.family ?? '') ?? 999) - (familyOrder.get(b.family ?? '') ?? 999) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  if (category) {
    const requested = bySlug.get(category);
    const parent = requested?.parentCategory
      ? await Category.findById(requested.parentCategory).select('slug name description image heroSection sortOrder translations').lean()
      : requested;
    const selected = parent
      ? { name: parent.translations?.[language]?.name || parent.name, description: parent.description, image: parent.image || '', heroSection: parent.heroSection ? { title: parent.heroSection.title || parent.name, subtitle: parent.heroSection.subtitle || '', description: parent.heroSection.description || parent.description || '', imageUrl: parent.heroSection.imageUrl || parent.image || '', enabled: parent.heroSection.enabled !== false } : { title: parent.name, subtitle: '', description: parent.description || '', imageUrl: parent.image || '', enabled: true } }
      : categories[0];
    config.cover.mainTitle = selected?.name || config.cover.mainTitle;
    config.cover.heroImage = selected?.heroSection.imageUrl || selected?.image || config.cover.heroImage;
    config.overview.blocks = [];
  }
  return { config, categories, products, total: first.total };
}
