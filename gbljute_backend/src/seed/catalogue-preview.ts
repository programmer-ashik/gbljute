/** Additive demo data for a disposable localhost catalogue_preview database only. */
import mongoose from 'mongoose';
import { Category } from '../models/category.model.js';
import { Product } from '../models/product.model.js';

const uri = process.env.MONGODB_URI ?? '';
const parsed = (() => { try { return new URL(uri); } catch { return null; } })();
if (process.env.NODE_ENV !== 'test' || !parsed || parsed.protocol !== 'mongodb:' ||
    !['127.0.0.1', 'localhost'].includes(parsed.hostname) || parsed.pathname !== '/catalogue_preview') {
  throw new Error('Preview seed requires NODE_ENV=test and a localhost catalogue_preview database');
}

const families = [
  { slug: 'bags', label: 'Bag', count: 3, extra: 1, code: 'BAG', description: 'Jute bag styles with available size, colour and SKU specifications.' },
  { slug: 'tote-bags', label: 'Tote Bag', count: 2, extra: 2, code: 'TOTE', description: 'Reusable tote styles with available size, colour and SKU specifications.' },
  { slug: 'rugs', label: 'Rug', count: 3, extra: 1, code: 'RUG', description: 'Natural fibre rug styles with available shape and dimension specifications.' },
  { slug: 'seagrass-home-decor', label: 'Seagrass Decor', count: 2, extra: 2, code: 'SEA', description: 'Seagrass home décor styles with available product specifications.' },
  { slug: 'jute-home-decor', label: 'Jute Decor', count: 2, extra: 2, code: 'JUTE', description: 'Jute home décor styles with available product specifications.' },
] as const;

type PreviewFamily = (typeof families)[number];
async function seedProduct(family: PreviewFamily, categoryId: mongoose.Types.ObjectId, index: number, serial: number) {
  const code = String(serial).padStart(3, '0');
  const sku = `TEST-${family.code}-${code}`;
  await Product.collection.updateOne({ csvImportKey: `catalogue-preview-${code}` }, { $setOnInsert: {
    csvImportKey: `catalogue-preview-${code}`, name: `TEST ONLY · ${family.label} ${index}`,
    itemCode: `TEST-${code}`, category: categoryId, subcategory: null,
    lifecycle: 'published', isActive: true, isB2B: true, images: [],
    description: 'Disposable catalogue preview fixture. Not a real product.',
    materials: { en: family.slug.includes('seagrass') ? 'Seagrass' : 'Jute', es: '' },
    minimumOrderQty: 1, variants: [{ sku, size: 'ONE', color: 'Natural', stock: 1, price: 0,
      widthCm: family.slug === 'rugs' ? 120 : 30, heightCm: family.slug === 'rugs' ? 180 : 40,
      attributes: { shape: family.slug === 'rugs' ? 'Rectangle' : 'Standard' } }],
    createdAt: new Date(), updatedAt: new Date(),
  } }, { upsert: true });
}

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, autoIndex: false });
  console.log('Connected to isolated catalogue preview database');
  let serial = 0;
  const categoryIds = new Map<string, mongoose.Types.ObjectId>();
  for (const family of families) {
    await Category.collection.updateOne({ slug: family.slug }, { $setOnInsert: {
      name: family.label + 's', slug: family.slug, description: family.description, isActive: true, sortOrder: serial,
    } }, { upsert: true });
    const category = await Category.collection.findOne({ slug: family.slug });
    if (!category) throw new Error('Preview category missing');
    categoryIds.set(family.slug, category._id);
    for (let index = 1; index <= family.count; index++) await seedProduct(family, category._id, index, ++serial);
  }
  // Keep the original 12 fixture keys intact; append eight products without reassigning their categories.
  for (const family of families) {
    const categoryId = categoryIds.get(family.slug);
    if (!categoryId) throw new Error('Preview category missing');
    for (let index = 1; index <= family.extra; index++) {
      await seedProduct(family, categoryId, family.count + index, ++serial);
    }
  }
  const count = await Product.collection.countDocuments({ csvImportKey: /^catalogue-preview-/ });
  console.log(`Isolated catalogue preview contains ${count} demo products`);
} finally {
  await mongoose.disconnect();
}
