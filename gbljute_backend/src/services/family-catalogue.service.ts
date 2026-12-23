import { Category } from "../models/category.model.js";
import { setContentsSummary, setContentsShort, setPieceRows } from "../utils/set-contents.js";
import { formatShapeSize, productShape, shapeSizeLabel, sizeOf } from "../utils/product-shape.js";
import { Product } from "../models/product.model.js";
import { categoryPath, familyOf, fieldsOf, families } from "../constants/product-families.js";
import { ApiError } from "../utils/api-error.js";
import type { SupportedLocale } from "../constants/locales.js";
import type { FilterQuery } from "mongoose";
import type { IProduct } from "../models/product.model.js";

export async function catalogueTaxonomy() {
  const rows = await Category.find().select("name slug previousSlugs parentCategory translations isActive deletedAt attributeDefinitions").sort({ sortOrder: 1, slug: 1 }).lean();
  const nodes = new Map(rows.map(row => [String(row._id), row]));
  const canonical = new Map(rows.map(row => [row.slug, row]));
  return rows.map(row => {
    const path = categoryPath(String(row._id), nodes);
    return { row, path, family: familyOf(path), fields: fieldsOf(path, canonical) };
  }).filter(entry => entry.path.length);
}

type Input = { category?: string; search?: string; sort: "name" | "newest"; page: number; limit: number;
  attribute?: string; value?: string; material?: string; color?: string; shape?: string; weave?: string;
  minWidth?: number; maxWidth?: number; minWeight?: number; maxWeight?: number; minGsm?: number; maxGsm?: number;
  maxMoq?: number; maxLeadTime?: number; customizable?: boolean; available?: boolean };
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function readCatalogue(input: Input, language: SupportedLocale, sku?: string, metadata = true) {
  const taxonomy = await catalogueTaxonomy();
  const active = taxonomy.map(entry => entry.row._id);
  const requested = taxonomy.find(e => e.row.previousSlugs?.includes(input.category ?? ""))?.row.slug ?? input.category;
  const canonical = families.some(f => f.slug === requested);
  const inScope = taxonomy.filter(entry => !input.category || (canonical && entry.family === requested) ||
    entry.path.some(node => node.slug === requested));
  const scope = inScope.map(entry => entry.row._id);
  const fieldDefs = new Map(inScope.flatMap(entry => entry.fields.filter(field => field.buyerVisible && field.filterable !== false).map(field => [field.key, field] as const)));
  const clauses: FilterQuery<IProduct>[] = [
    { category: { $in: active } },
    { $or: [{ subcategory: null }, { subcategory: { $in: active } }] },
    { $or: [{ subcategory: { $in: scope } }, { subcategory: null, category: { $in: scope } }, { secondaryCategoryIds: { $in: scope } }] },
  ];
  if (input.search) {
    const rx = new RegExp(escapeRegex(input.search), "i");
    clauses.push({ $or: [{ name: rx }, { itemCode: rx }, { "variants.sku": rx }, { ["translations.title." + language]: rx }] });
  }
  if (input.attribute && input.value) {
    if (!fieldDefs.has(input.attribute)) clauses.push({ _id: { $in: [] } });
    const allowed = taxonomy.filter(entry => entry.fields.some(f => f.key === input.attribute && f.buyerVisible && f.filterable !== false)).map(entry => entry.row._id);
    clauses.push({ $or: [{ subcategory: { $in: allowed } }, { subcategory: null, category: { $in: allowed } }] },
      { ["variants.attributes." + input.attribute]: input.value });
  }
  if (input.material) clauses.push({ $or: [{ "materials.en": new RegExp(escapeRegex(input.material), "i") }, { "materials.es": new RegExp(escapeRegex(input.material), "i") }, { "variants.attributes.material": input.material }] });
  const variantTerms: FilterQuery<IProduct>[] = [];
  if (input.color) variantTerms.push({ $or: [{ color: input.color }, { "colorName.en": input.color }, { "colorName.es": input.color }] } as FilterQuery<IProduct>);
  if (input.shape) variantTerms.push({ "attributes.shape": input.shape } as FilterQuery<IProduct>);
  if (input.weave) variantTerms.push({ "attributes.weave": input.weave } as FilterQuery<IProduct>);
  if (input.minWidth != null) variantTerms.push({ widthCm: { $gte: input.minWidth } } as FilterQuery<IProduct>);
  if (input.maxWidth != null) variantTerms.push({ widthCm: { $lte: input.maxWidth } } as FilterQuery<IProduct>);
  if (input.minWeight != null) variantTerms.push({ weight: { $gte: input.minWeight * 1000 } } as FilterQuery<IProduct>);
  if (input.maxWeight != null) variantTerms.push({ weight: { $lte: input.maxWeight * 1000 } } as FilterQuery<IProduct>);
  if (input.available) variantTerms.push({ stock: { $gt: 0 } } as FilterQuery<IProduct>);
  if (sku) variantTerms.push({ sku } as FilterQuery<IProduct>);
  if (variantTerms.length) clauses.push({ variants: { $elemMatch: { $and: variantTerms } } });
  if (input.minGsm != null) clauses.push({ gsm: { $gte: input.minGsm } });
  if (input.maxGsm != null) clauses.push({ gsm: { $lte: input.maxGsm } });
  if (input.maxMoq != null) clauses.push({ minimumOrderQty: { $lte: input.maxMoq } });
  if (input.maxLeadTime != null) clauses.push({ leadTimeDays: { $lte: input.maxLeadTime } });
  if (input.customizable != null) clauses.push({ isCustomizable: input.customizable });
  const filter = { lifecycle: { $nin: ["draft", "archived"] }, isActive: true, isB2B: { $ne: false }, $and: clauses };
  const baseVisibility = { lifecycle: { $nin: ["draft", "archived"] }, isActive: true, isB2B: { $ne: false } };
  const countFor = (slug: string) => {
    const ids = taxonomy.filter(entry => entry.family === slug || entry.path.some(node => node.slug === slug)).map(entry => entry.row._id);
    return ids.length ? Product.countDocuments({ ...baseVisibility, $or: [{ category: { $in: ids } }, { subcategory: { $in: ids } }, { secondaryCategoryIds: { $in: ids } }] }) : Promise.resolve(0);
  };
  const counts = metadata ? await Promise.all(families.map(f => countFor(f.slug))) : families.map(() => 0);
  const [colorValues, shapeValues, weaveValues, materialValues] = metadata ? await Promise.all([
    Product.distinct("variants.color", filter), Product.distinct("variants.attributes.shape", filter),
    Product.distinct("variants.attributes.weave", filter), Product.distinct(`materials.${language}`, filter),
  ]) : [[], [], [], []];
  const cleanValues = (values: unknown[]) => values.filter((v): v is string => typeof v === "string" && !!v.trim()).sort((a,b)=>a.localeCompare(b));
  const [products, total] = await Promise.all([
    Product.find(filter).select("name itemCode slug translations images variants.sku variants.title variants.stock variants.color variants.colorName variants.size variants.weight variants.images variants.specifications variants.widthCm variants.heightCm variants.depthCm variants.dimensions variants.attributes category subcategory minimumOrderQty unitType setContents shape widthCm heightCm depthCm dimensions materials leadTimeDays hsCode description specifications packagingNotes careInstructions gsm countryOfOrigin isCustomizable isFeatured createdAt")
      .sort(input.sort === "name" ? { name: 1, _id: 1 } : { createdAt: -1, _id: 1 })
      .skip((input.page - 1) * input.limit).limit(input.limit).lean(), Product.countDocuments(filter),
  ]);
  const byId = new Map(taxonomy.map(entry => [String(entry.row._id), entry]));
  const data = products.map(product => {
    const entry = byId.get(String(product.subcategory ?? product.category));
    const img = product.images?.[0];
    // Round, box, bag or flat: how every size of this product is written (Ø 33 × H 30 cm…).
    const shape = productShape(product.shape, (entry?.path ?? []).map(node => node.slug));
    // A variant without its own size uses the product's size.
    const productSize = formatShapeSize(shape, sizeOf(product), language);
    return {
      id: String(product._id), itemCode: product.itemCode, name: product.translations?.title?.[language] || product.name,
      family: entry?.family, category: entry?.row.slug, image: typeof img === "string" ? img : img?.url,
      moq: product.minimumOrderQty, leadTimeDays: product.leadTimeDays, hsCode: product.hsCode,
      unitType: product.unitType,
      setSummary: product.unitType === "set" ? setContentsSummary(product.setContents, language) : "",
      setShort: product.unitType === "set" ? setContentsShort(product.setContents, language) : "",
      setPieces: product.unitType === "set"
        ? setPieceRows(product.setContents, language).map(piece => ({
            ...piece, sizeText: formatShapeSize(shape, { w: piece.widthCm, h: piece.heightCm, d: piece.depthCm }, language),
          }))
        : [],
      shape, sizeLabel: shapeSizeLabel(shape, language),
      materials: product.materials?.[language] || product.materials?.en,
      description: product.translations?.description?.[language] || product.description,
      specifications: product.specifications?.[language] || product.specifications?.en,
      packaging: product.packagingNotes?.[language] || product.packagingNotes?.en,
      care: product.careInstructions?.[language] || product.careInstructions?.en,
      gsm: product.gsm, origin: product.countryOfOrigin, customizable: product.isCustomizable,
      featured: product.isFeatured, images: product.images?.map(i => typeof i === "string" ? i : i.url),
      siblingVariants: sku ? (product.variants ?? []).map(v => ({ sku: v.sku, color: v.colorName?.[language] || v.color, size: v.size })) : undefined,
      variants: (product.variants ?? []).filter(v => (!sku || v.sku === sku) &&
        (!input.attribute || !input.value || v.attributes?.[input.attribute] === input.value) &&
        (!input.color || v.color === input.color || v.colorName?.en === input.color || v.colorName?.es === input.color) &&
        (!input.shape || v.attributes?.shape === input.shape) && (!input.weave || v.attributes?.weave === input.weave) &&
        (input.minWidth == null || (v.widthCm ?? -1) >= input.minWidth) &&
        (input.maxWidth == null || (v.widthCm ?? Infinity) <= input.maxWidth) &&
        (input.minWeight == null || (v.weight ?? -1) >= input.minWeight * 1000) &&
        (input.maxWeight == null || (v.weight ?? Infinity) <= input.maxWeight * 1000) &&
        (!input.available || v.stock > 0)).map(v => ({
        sku: v.sku, title: v.title?.[language] || v.title?.en, size: v.size, image: typeof v.images?.[0] === "string" ? v.images[0] : v.images?.[0]?.url,
        images: (v.images ?? []).map(image => typeof image === "string" ? image : image.url), stockStatus: v.stock > 0 ? "in_stock" : "inquire",
        specifications: v.specifications?.[language] || v.specifications?.en,
        weightKg: v.weight == null ? undefined : v.weight / 1000, color: v.colorName?.[language] || v.color,
        widthCm: v.widthCm, heightCm: v.heightCm, depthCm: v.depthCm,
        sizeText: formatShapeSize(shape, sizeOf(v), language) || productSize,
        attributes: Object.fromEntries((entry?.fields ?? []).filter(f => f.buyerVisible && v.attributes?.[f.key])
          .map(f => [f.label, v.attributes![f.key]])),
      })),
    };
  });
  if (sku && !data.length) throw new ApiError(404, "Catalogue SKU not found");
  return { data, total, facets: { color: cleanValues(colorValues), shape: cleanValues(shapeValues), weave: cleanValues(weaveValues), material: cleanValues(materialValues) },
    familyCounts: Object.fromEntries(families.map((f,i) => [f.slug, counts[i]])), page: input.page, limit: input.limit, canonicalCategory: requested, fields: [...fieldDefs.values()],
    categories: [
      ...families.map(f => ({ slug: f.slug, family: f.slug, depth: 0, name: language === "es" ? f.es : f.name })),
      ...taxonomy.filter(({ row }) => !families.some(f => f.slug === row.slug)).map(({ row, family, path }) => ({ slug: row.slug, family, depth: path.length, name: row.translations?.[language]?.name || row.name })),
    ] };
}
