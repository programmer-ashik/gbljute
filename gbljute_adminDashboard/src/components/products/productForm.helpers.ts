import { modulesErrors, modulesFromProduct, modulesToPayload, type ModulesFormValue } from '@/components/customization/modulesForm';
import { z } from 'zod';
import { cartonListError, cartonRowsFromProduct, cartonRowsToPayload, type CartonRow } from './cartonRows';
import type { CreateProductRequest, Product, ProductSize, SetContents } from '@/types';
import { productImageSrc, refId } from '@/utils/product';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Select a valid category');

const optionalUrlList = z.string().refine((value) => {
  if (!value.trim()) return true;
  return value.split(',').every((item) => {
    return validSiteUrl(item.trim()) && Boolean(item.trim());
  });
}, 'Use valid image URLs, separated by commas');

const publicSiteOrigin = (): string => {
  const configured = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim();
  if (configured && !/localhost:5173|127\.0\.0\.1:5173/.test(configured)) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined' && !/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) {
    return window.location.origin;
  }
  return 'http://localhost:3000';
};

const validSiteUrl = (value: string): boolean => {
  if (!value.trim()) return true;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try { return /^https?:$/.test(new URL(value).protocol); } catch { return false; }
};

const absoluteSiteUrl = (value: string): string =>
  value.startsWith('/') && !value.startsWith('//') ? new URL(value, publicSiteOrigin()).toString() : value;

export const productImageRowSchema = z.object({
  url: z.string().min(1, 'Add an image URL').refine(validSiteUrl, 'Enter an HTTPS URL or a site-relative path'),
  altEn: z.string().optional(),
  altEs: z.string().optional(),
});

export const productVariantRowSchema = z.object({
  itemCode: z.string().optional(),
  slug: z.string().optional(),
  size: z.enum(['S', 'M', 'L', 'XL', 'ONE']),
  color: z.string().min(1, 'Color is required'),
  colorEs: z.string().optional(),
  colorHex: z.string().min(1, 'Hex code is required'),
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative'),
  price: z.coerce.number().positive('Variant price must be positive'),
  sku: z.string().min(1, 'Variant SKU is required').max(50),
  weight: z.coerce.number().min(0).optional(),
  widthCm: z.coerce.number().min(0).optional(),
  heightCm: z.coerce.number().min(0).optional(),
  depthCm: z.coerce.number().min(0).optional(),
  dimensions: z.string().optional(),
  isPrimary: z.boolean().optional(),
  imagesText: optionalUrlList.optional(),
  titleEn: z.string().optional(),
  titleEs: z.string().optional(),
  descriptionEn: z.string().optional(),
  descriptionEs: z.string().optional(),
  specificationsEn: z.string().optional(),
  specificationsEs: z.string().optional(),
  manufacturerEn: z.string().optional(),
  manufacturerEs: z.string().optional(),
  materialsEn: z.string().optional(),
  materialsEs: z.string().optional(),
});

export const volumeTierRowSchema = z.object({
  minQty: z.coerce.number().int().min(1),
  maxQty: z.string().optional(),
  discountPct: z.coerce.number().min(0).max(100),
  unitPrice: z.string().optional(),
});

export const customizationSideRowSchema = z.object({
  key: z.string().min(1, 'Side key is required').max(40),
  labelEn: z.string().min(1, 'English label is required'),
  labelEs: z.string().optional(),
  extraPrice: z.coerce.number().min(0),
});

export const SET_PIECE_NAME_OPTIONS = [
  { value: 'large', label: 'Large' },
  { value: 'medium', label: 'Medium' },
  { value: 'small', label: 'Small' },
  { value: 'extraSmall', label: 'Extra small' },
  { value: 'piece', label: 'Piece' },
  { value: 'custom', label: 'Own name…' },
] as const;

export const setPieceRowSchema = z.object({
  name: z.enum(['large', 'medium', 'small', 'extraSmall', 'piece', 'custom']),
  label: z.string().max(60).optional(),
  quantity: z.coerce.number().int().min(1, 'At least 1').max(100),
  widthCm: z.coerce.number().min(0),
  heightCm: z.coerce.number().min(0),
  depthCm: z.coerce.number().min(0),
  weightKg: z.coerce.number().min(0),
});

export const emptySetPieceRow = { name: 'piece' as const, label: '', quantity: 1, widthCm: 0, heightCm: 0, depthCm: 0, weightKg: 0 };

type SetPieceRowName = z.infer<typeof setPieceRowSchema>['name'];

/**
 * Starting layouts for common sets. They only fill names and quantities:
 * sizes and weights stay 0 so the admin always enters the real measurements.
 */
export const SET_TEMPLATES: ReadonlyArray<{ id: string; label: string; nested: boolean; pieces: ReadonlyArray<{ name: SetPieceRowName; quantity: number }> }> = [
  { id: 'nested-2', label: 'Nested 2 (L, S)', nested: true, pieces: [{ name: 'large', quantity: 1 }, { name: 'small', quantity: 1 }] },
  { id: 'nested-3', label: 'Nested 3 (L, M, S)', nested: true, pieces: [{ name: 'large', quantity: 1 }, { name: 'medium', quantity: 1 }, { name: 'small', quantity: 1 }] },
  {
    id: 'nested-4',
    label: 'Nested 4 (L, M, S, XS)',
    nested: true,
    pieces: [{ name: 'large', quantity: 1 }, { name: 'medium', quantity: 1 }, { name: 'small', quantity: 1 }, { name: 'extraSmall', quantity: 1 }],
  },
  { id: 'same-4', label: '4 matching pieces', nested: false, pieces: [{ name: 'piece', quantity: 4 }] },
  { id: 'same-6', label: '6 matching pieces', nested: false, pieces: [{ name: 'piece', quantity: 6 }] },
  { id: 'same-8', label: '8 matching pieces', nested: false, pieces: [{ name: 'piece', quantity: 8 }] },
];

export const setTemplateRows = (templateId: string) => {
  const template = SET_TEMPLATES.find((item) => item.id === templateId);
  if (!template) return null;
  return { nested: template.nested, rows: template.pieces.map((piece) => ({ ...emptySetPieceRow, name: piece.name, quantity: piece.quantity })) };
};

export const productFormSchema = z
  .object({
    titleEn: z.string().min(2, 'English name must be at least 2 characters'),
    titleEs: z.string().optional(),
    descriptionEn: z.string().min(10, 'English description must be at least 10 characters'),
    descriptionEs: z.string().optional(),
    specificationsEn: z.string().optional(),
    specificationsEs: z.string().optional(),
    manufacturerEn: z.string().optional(),
    manufacturerEs: z.string().optional(),
    materialsEn: z.string().optional(),
    materialsEs: z.string().optional(),
    slug: z.string().min(2, 'Slug must be at least 2 characters'),
    sku: z.string().max(50).optional(),
    itemCode: z.string().max(40).optional(),
    autoItemCode: z.boolean(),
    price: z.coerce.number().positive('Price must be positive'),
    discountPrice: z.string().optional(),
    stock: z.coerce.number().int().min(0, 'Stock cannot be negative'),
    productWidthCm: z.coerce.number().min(0),
    productHeightCm: z.coerce.number().min(0),
    productDepthCm: z.coerce.number().min(0),
    productDimensions: z.string().max(80).optional(),
    productWeightGr: z.coerce.number().min(0),
    productMeasure: z.enum(['size', 'weight']),
    categoryId: objectId,
    secondaryCategoryIds: z.array(objectId).optional(),
    subCategoryId: z.string().optional(),
    images: z.array(productImageRowSchema).min(1, 'At least one product image is required'),
    variants: z.array(productVariantRowSchema),
    metaTitleEn: z.string().optional(),
    metaTitleEs: z.string().optional(),
    metaDescriptionEn: z.string().optional(),
    metaDescriptionEs: z.string().optional(),
    keywords: z.string().optional(),
    canonicalUrl: z.string().refine(validSiteUrl, 'Enter an HTTPS URL or a site-relative path').optional(),
    lifecycle: z.enum(["draft", "published", "archived"]).optional(),
    isActive: z.boolean(),
    isFeatured: z.boolean(),
    customizationEnabled: z.boolean(),
    customizationMoq: z.coerce.number().int().min(1),
    brandedSurcharge: z.coerce.number().min(0),
    boxUnits: z.coerce.number().int().min(1),
    boxExtraDiscount: z.coerce.number().min(0).max(100),
    boxLength: z.coerce.number().min(0),
    boxWidth: z.coerce.number().min(0),
    boxHeight: z.coerce.number().min(0),
    unitType: z.enum(['piece', 'set', 'dozen']),
    setNested: z.boolean(),
    setPieces: z.array(setPieceRowSchema),
    isB2B: z.boolean(),
    isB2C: z.boolean(),
    minimumOrderQty: z.coerce.number().int().min(1),
    hsCode: z.string().max(12).optional(),
    /** 0 = no fabric weight (the website then shows none). */
    gsm: z.coerce.number().min(0, 'GSM cannot be negative').max(5000, 'GSM looks too large'),
    /** '' = shape from the category. */
    shape: z.enum(['', 'round', 'box', 'bag', 'flat']),
    countryOfOrigin: z.string().max(80).optional(),
    volumeTiers: z.array(volumeTierRowSchema).min(1),
    customizationSides: z.array(customizationSideRowSchema).min(1),
    /** Buyer customization modules, choices and price rules (edited as one block). */
    customizationModules: z.custom<ModulesFormValue>((value) => typeof value === 'object' && value !== null),
    /** Cartons buyers can choose (edited as one block). */
    cartonOptions: z.custom<CartonRow[]>((value) => Array.isArray(value)),
  })
  .superRefine((values, ctx) => {
    const cartonError = cartonListError(values.cartonOptions);
    if (cartonError) ctx.addIssue({ code: z.ZodIssueCode.custom, message: cartonError, path: ['cartonOptions'] });
    if (values.customizationEnabled) {
      const [first] = modulesErrors(values.customizationModules);
      if (first) ctx.addIssue({ code: z.ZodIssueCode.custom, message: first, path: ['customizationModules'] });
    }
    if (values.unitType === 'set') {
      const total = values.setPieces.reduce((sum, piece) => sum + (Number(piece.quantity) || 0), 0);
      if (total < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'A set holds at least 2 pieces: add the pieces it contains',
          path: ['setPieces'],
        });
      }
      values.setPieces.forEach((piece, index) => {
        if (piece.name === 'custom' && !piece.label?.trim()) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Name this piece', path: ['setPieces', index, 'label'] });
        }
      });
    }

    if (values.variants.length === 0 && !values.sku?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'SKU is required when no variants are added',
        path: ['sku'],
      });
    }

    const discount = values.discountPrice?.trim();
    if (discount) {
      const amount = Number(discount);
      if (Number.isNaN(amount) || amount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Discount must be a positive number',
          path: ['discountPrice'],
        });
      } else if (amount >= values.price) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Discount price must be lower than the base price',
          path: ['discountPrice'],
        });
      }
    }

    const variantSkus = values.variants.map((variant) => variant.sku.trim().toUpperCase());
    const seen = new Set<string>();
    variantSkus.forEach((sku, index) => {
      if (seen.has(sku)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'SKU values must be unique',
          path: ['variants', index, 'sku'],
        });
      }
      seen.add(sku);
    });
    // A saved product SKU may reference any existing variant, including a
    // primary variant that is not the first row in the edit form.
  });

export type ProductFormValues = z.infer<typeof productFormSchema>;

export const emptyImageRow = { url: '', altEn: '', altEs: '' };

export const emptyVariantRow = {
  itemCode: '',
  slug: '',
  size: 'ONE' as ProductSize,
  color: 'Natural',
  colorEs: 'Natural',
  colorHex: '#C4A574',
  stock: 0,
  price: 0,
  sku: '',
  weight: 0,
  // No pre-filled size: the storefront must only show sizes the admin really entered.
  widthCm: 0,
  heightCm: 0,
  depthCm: 0,
  dimensions: '',
  isPrimary: false,
  imagesText: '',
  titleEn: '',
  titleEs: '',
  descriptionEn: '',
  descriptionEs: '',
  specificationsEn: '',
  specificationsEs: '',
  manufacturerEn: '',
  manufacturerEs: '',
  materialsEn: '',
  materialsEs: '',
};

export const defaultVolumeTiers = [
  { minQty: 1, maxQty: '49', discountPct: 0, unitPrice: '' },
  { minQty: 50, maxQty: '100', discountPct: 15, unitPrice: '' },
  { minQty: 101, maxQty: '500', discountPct: 25, unitPrice: '' },
  { minQty: 501, maxQty: '', discountPct: 35, unitPrice: '' },
];

export const defaultCustomizationSides = [
  { key: 'front', labelEn: 'Front', labelEs: 'Frente', extraPrice: 0.35 },
  { key: 'back', labelEn: 'Back', labelEs: 'Reverso', extraPrice: 0.35 },
];

export const defaultProductFormValues: ProductFormValues = {
  titleEn: '',
  titleEs: '',
  descriptionEn: '',
  descriptionEs: '',
  specificationsEn: '',
  specificationsEs: '',
  manufacturerEn: 'Made in Bangladesh',
  manufacturerEs: '',
  materialsEn: '100% jute',
  materialsEs: '',
  slug: '',
  sku: '',
  itemCode: '',
  autoItemCode: true,
  price: 0,
  discountPrice: '',
  stock: 0,
  productWidthCm: 0,
  productHeightCm: 0,
  productDepthCm: 0,
  productDimensions: '',
  productWeightGr: 0,
  productMeasure: 'size',
  categoryId: '',
  subCategoryId: '',
  images: [{ ...emptyImageRow }],
  variants: [],
  metaTitleEn: '',
  metaTitleEs: '',
  metaDescriptionEn: '',
  metaDescriptionEs: '',
  keywords: '',
  canonicalUrl: '',
  isActive: true,
  isFeatured: false,
  customizationEnabled: true,
  customizationMoq: 50,
  brandedSurcharge: 0,
  boxUnits: 150,
  boxExtraDiscount: 2,
  boxLength: 0,
  boxWidth: 0,
  boxHeight: 0,
  unitType: 'piece',
  setNested: false,
  setPieces: [],
  isB2B: true,
  isB2C: true,
  minimumOrderQty: 1,
  hsCode: '',
  gsm: 0,
  shape: '',
  countryOfOrigin: 'Bangladesh',
  volumeTiers: defaultVolumeTiers,
  customizationSides: defaultCustomizationSides,
  customizationModules: modulesFromProduct(),
  cartonOptions: [],
};

export const splitUrls = (value?: string): string[] =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map(absoluteSiteUrl);

export function productToFormValues(product: Product): ProductFormValues {
  const productImages = Array.isArray(product.images) ? product.images.filter(Boolean) : [];
  const images = productImages.length
    ? productImages.map((image) => ({
        url: productImageSrc(image) ?? '',
        altEn: typeof image === 'string' ? '' : image.altText?.en ?? '',
        altEs: typeof image === 'string' ? '' : image.altText?.es ?? '',
      }))
    : [{ ...emptyImageRow }];

  return {
    titleEn: product.translations?.en?.name || product.name,
    titleEs: product.translations?.es?.name || product.name,
    descriptionEn: product.translations?.en?.description || product.description || '',
    descriptionEs: product.translations?.es?.description || '',
    specificationsEn:
      product.specifications?.en || product.translations?.en?.specifications || '',
    specificationsEs:
      product.specifications?.es || product.translations?.es?.specifications || '',
    manufacturerEn:
      product.manufacturer?.en || product.translations?.en?.manufacturer || '',
    manufacturerEs:
      product.manufacturer?.es || product.translations?.es?.manufacturer || '',
    materialsEn: product.materials?.en || product.translations?.en?.materials || '',
    materialsEs: product.materials?.es || product.translations?.es?.materials || '',
    slug: product.slug,
    sku: product.sku ?? product.variants?.[0]?.sku ?? '',
    itemCode: product.itemCode ?? '',
    autoItemCode: false,
    price: product.basePrice,
    discountPrice: product.discountPrice ? String(product.discountPrice) : '',
    stock: product.stock ?? 0,
    productWidthCm: product.widthCm ?? 0,
    productHeightCm: product.heightCm ?? 0,
    productDepthCm: product.depthCm ?? 0,
    productDimensions: product.dimensions ?? '',
    productWeightGr: product.weight ?? 0,
    productMeasure: product.primaryMeasure ?? (product.weight && !product.widthCm ? 'weight' : 'size'),
    categoryId: refId(product.category),
    secondaryCategoryIds: Array.isArray(product.secondaryCategoryIds)
      ? product.secondaryCategoryIds.map(refId).filter(Boolean)
      : [],
    subCategoryId: refId(product.subcategory),
    images,
    variants: (Array.isArray(product.variants) ? product.variants : []).filter(Boolean).map((variant, index) => ({
      itemCode: variant.itemCode ?? '',
      slug: variant.slug ?? '',
      size: variant.size,
      color: variant.colorName?.en || variant.color,
      colorEs: variant.colorName?.es || variant.color,
      colorHex: variant.colorHex || '#C4A574',
      stock: variant.stock,
      price: variant.price,
      sku: variant.sku,
      // Empty stays empty: a missing size or weight must never be saved back as a made-up value.
      weight: variant.weight ?? 0,
      widthCm: variant.widthCm ?? 0,
      heightCm: variant.heightCm ?? 0,
      depthCm: variant.depthCm ?? 0,
      dimensions: variant.dimensions ?? '',
      isPrimary: variant.isPrimary ?? index === 0,
      imagesText: (variant.images ?? [])
        .map((image) => (typeof image === 'string' ? image : image.url))
        .join(', '),
      titleEn: variant.title?.en ?? '',
      titleEs: variant.title?.es ?? '',
      descriptionEn: variant.description?.en ?? '',
      descriptionEs: variant.description?.es ?? '',
      specificationsEn: variant.specifications?.en ?? '',
      specificationsEs: variant.specifications?.es ?? '',
      manufacturerEn: variant.manufacturer?.en ?? '',
      manufacturerEs: variant.manufacturer?.es ?? '',
      materialsEn: variant.materials?.en ?? '',
      materialsEs: variant.materials?.es ?? '',
    })),
    metaTitleEn: product.seo?.metaTitle?.en ?? '',
    metaTitleEs: product.seo?.metaTitle?.es ?? '',
    metaDescriptionEn: product.seo?.metaDescription?.en ?? '',
    metaDescriptionEs: product.seo?.metaDescription?.es ?? '',
    keywords: (Array.isArray(product.seo?.keywords) ? product.seo.keywords : []).join(', '),
    canonicalUrl: product.seo?.canonicalUrl ?? '',
    lifecycle: product.lifecycle ?? (product.isActive ? "published" : "draft"),
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    customizationEnabled: product.customization?.enabled ?? product.isCustomizable ?? true,
    customizationMoq: product.customization?.moq ?? 50,
    brandedSurcharge: product.customization?.brandedSurcharge ?? 0,
    boxUnits: product.unitsPerBox ?? product.boxPricing?.unitsPerBox ?? 150,
    boxExtraDiscount: product.boxPricing?.extraDiscountPct ?? 2,
    boxLength: product.boxSize?.length ?? 0,
    boxWidth: product.boxSize?.width ?? 0,
    boxHeight: product.boxSize?.height ?? 0,
    unitType: product.unitType ?? 'piece',
    setNested: product.setContents?.nested ?? false,
    setPieces: (product.setContents?.pieces ?? []).map((piece) => ({
      name: piece.name,
      label: piece.label ?? '',
      quantity: piece.quantity,
      widthCm: piece.widthCm ?? 0,
      heightCm: piece.heightCm ?? 0,
      depthCm: piece.depthCm ?? 0,
      weightKg: piece.weightKg ?? 0,
    })),
    isB2B: product.isB2B ?? true,
    isB2C: product.isB2C ?? true,
    minimumOrderQty: product.minimumOrderQty ?? product.customization?.moq ?? 1,
    hsCode: product.hsCode ?? '',
    gsm: product.gsm ?? 0,
    shape: product.shape ?? '',
    countryOfOrigin: product.countryOfOrigin ?? 'Bangladesh',
    volumeTiers: product.volumeTiers?.length
      ? product.volumeTiers.map((tier) => ({
          minQty: tier.minQty,
          maxQty: tier.maxQty == null ? '' : String(tier.maxQty),
          discountPct: tier.discountPct,
          unitPrice: tier.unitPrice == null ? '' : String(tier.unitPrice),
        }))
      : defaultVolumeTiers,
    customizationSides: product.customization?.sides?.length
      ? product.customization.sides.map((side) => ({
          key: side.key,
          labelEn: side.label?.en || side.key,
          labelEs: side.label?.es || side.label?.en || side.key,
          extraPrice: side.extraPrice ?? 0,
        }))
      : defaultCustomizationSides,
    customizationModules: modulesFromProduct(product.customization),
    cartonOptions: cartonRowsFromProduct(product.cartonOptions),
  };
}

/** Empty sizes (0) are left out, so the storefront only shows what the admin entered. */
const setContentsPayload = (values: ProductFormValues): SetContents => ({
  nested: values.setNested,
  pieces: values.setPieces.map((piece) => ({
    name: piece.name,
    label: piece.name === 'custom' ? piece.label?.trim() || undefined : undefined,
    quantity: piece.quantity,
    widthCm: piece.widthCm || undefined,
    heightCm: piece.heightCm || undefined,
    depthCm: piece.depthCm || undefined,
    weightKg: piece.weightKg || undefined,
  })),
});

export function formValuesToPayload(
  values: ProductFormValues,
): CreateProductRequest {
  const discount = values.discountPrice?.trim();
  const keywords = values.keywords
    ? values.keywords
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
  const subCategoryId = /^[0-9a-fA-F]{24}$/.test(values.subCategoryId ?? '')
    ? values.subCategoryId
    : null;
  const variants = values.variants.map((variant, index) => {
    return {
      itemCode: variant.itemCode?.trim() || undefined,
      slug: variant.slug?.trim() || undefined,
      size: variant.size,
      color: variant.color.trim(),
      colorName: {
        en: variant.color.trim(),
      },
      colorHex: variant.colorHex.trim(),
      stock: variant.stock,
      price: variant.price,
      sku: variant.sku.trim(),
      weight: variant.weight || undefined,
      widthCm: variant.widthCm || undefined,
      heightCm: variant.heightCm || undefined,
      depthCm: variant.depthCm || undefined,
      dimensions: (() => {
        const typed = variant.dimensions?.trim();
        if (typed) return typed;
        const parts = [variant.widthCm, variant.heightCm, variant.depthCm].filter(
          (value) => value != null && Number(value) > 0,
        );
        return parts.length ? `D:${parts.join('x')}` : undefined;
      })(),
      isPrimary:
        Boolean(variant.isPrimary)
        || (index === 0 && !values.variants.some((item) => item.isPrimary)),
      images: splitUrls(variant.imagesText),
      title: {
        en: variant.titleEn?.trim() || '',
      },
      description: {
        en: variant.descriptionEn?.trim() || '',
      },
      specifications: {
        en: variant.specificationsEn?.trim() || '',
      },
      manufacturer: {
        en: variant.manufacturerEn?.trim() || '',
      },
      materials: {
        en: variant.materialsEn?.trim() || '',
      },
    };
  });

  return {
    name: values.titleEn.trim(),
    slug: values.slug.trim(),
    description: values.descriptionEn.trim(),
    sku: values.sku?.trim() || variants[0]?.sku,
    itemCode: values.autoItemCode ? undefined : values.itemCode?.trim() || undefined,
    isCustomizable: values.customizationEnabled,
    unitType: values.unitType,
    setContents: values.unitType === 'set' ? setContentsPayload(values) : null,
    boxSize: {
      length: values.boxLength,
      width: values.boxWidth,
      height: values.boxHeight,
    },
    unitsPerBox: values.boxUnits,
    cartonOptions: cartonRowsToPayload(values.cartonOptions),
    isB2B: values.isB2B,
    isB2C: values.isB2C,
    minimumOrderQty: values.minimumOrderQty,
    hsCode: values.hsCode?.trim() || undefined,
    // Always sent, so clearing the field removes a GSM saved earlier.
    gsm: values.gsm > 0 ? values.gsm : 0,
    // null clears a saved shape, so the category default applies again.
    shape: values.shape || null,
    countryOfOrigin: values.countryOfOrigin?.trim() || undefined,
    category: values.categoryId,
    secondaryCategoryIds: values.secondaryCategoryIds ?? [],
    categoryId: values.categoryId,
    subcategory: subCategoryId || null,
    subCategoryId: subCategoryId || null,
    basePrice: values.price,
    discountPrice: discount ? Number(discount) : null,
    stock: variants.length > 0 ? variants.reduce((sum, item) => sum + item.stock, 0) : values.stock,
    widthCm: values.productWidthCm || undefined,
    heightCm: values.productHeightCm || undefined,
    depthCm: values.productDepthCm || undefined,
    dimensions: values.productDimensions?.trim() || undefined,
    weight: values.productWeightGr || undefined,
    primaryMeasure: values.productMeasure,
    cbmPerUnit: values.productWidthCm > 0 && values.productHeightCm > 0 && values.productDepthCm > 0
      ? Number(((values.productWidthCm * values.productHeightCm * values.productDepthCm) / 1_000_000).toFixed(6))
      : undefined,
    variants: variants.length > 0 ? variants : undefined,
    images: values.images.map((image) => ({
      url: absoluteSiteUrl(image.url.trim()),
      altText: {
        en: image.altEn?.trim() || values.titleEn.trim(),
      },
    })),
    title: {
      en: values.titleEn.trim(),
    },
    translations: {
      title: {
        en: values.titleEn.trim(),
      },
      description: {
        en: values.descriptionEn.trim(),
      },
      en: {
        name: values.titleEn.trim(),
        description: values.descriptionEn.trim(),
        specifications: values.specificationsEn?.trim() || '',
        manufacturer: values.manufacturerEn?.trim() || '',
        materials: values.materialsEn?.trim() || '',
      },
    },
    specifications: {
      en: values.specificationsEn?.trim() || '',
    },
    manufacturer: {
      en: values.manufacturerEn?.trim() || '',
    },
    materials: {
      en: values.materialsEn?.trim() || '',
    },
    seo: {
      metaTitle: {
        en: values.metaTitleEn?.trim() || values.titleEn.trim(),
      },
      metaDescription: {
        en: values.metaDescriptionEn?.trim() || values.descriptionEn.trim(),
      },
      keywords,
      canonicalUrl: values.canonicalUrl?.trim() ? absoluteSiteUrl(values.canonicalUrl.trim()) : undefined,
    },
    lifecycle: values.lifecycle ?? (values.isActive ? "published" : "draft"),
    isActive: values.lifecycle ? values.lifecycle === "published" : values.isActive,
    isFeatured: values.isFeatured,
    volumeTiers: values.volumeTiers.map((tier) => ({
      minQty: tier.minQty,
      maxQty: tier.maxQty?.trim() ? Number(tier.maxQty) : null,
      discountPct: tier.discountPct,
      unitPrice: tier.unitPrice?.trim() ? Number(tier.unitPrice) : null,
    })),
    boxPricing: {
      unitsPerBox: values.boxUnits,
      extraDiscountPct: values.boxExtraDiscount,
    },
    customization: {
      enabled: values.customizationEnabled,
      moq: values.customizationMoq,
      brandedSurcharge: values.brandedSurcharge,
      sides: values.customizationSides.map((side) => {
        return {
          key: side.key.trim().toLowerCase().replace(/\s+/g, '-'),
          label: {
            en: side.labelEn.trim(),
          },
          extraPrice: side.extraPrice,
        };
      }),
      ...modulesToPayload(values.customizationModules),
    },
  } as CreateProductRequest;
}

/**
 * Form values for "Duplicate product": everything is copied except identity.
 * Item code, SKUs and web addresses are cleared so the form assigns new ones,
 * and the copy starts as a draft so nothing goes live by accident.
 */
export function productToDuplicateFormValues(product: Product): ProductFormValues {
  const values = productToFormValues(product);
  return {
    ...values,
    titleEn: `${values.titleEn} (copy)`,
    titleEs: values.titleEs ? `${values.titleEs} (copia)` : values.titleEs,
    slug: '',
    sku: '',
    itemCode: '',
    autoItemCode: true,
    canonicalUrl: '',
    metaTitleEn: '',
    metaTitleEs: '',
    lifecycle: 'draft',
    isActive: false,
    isFeatured: false,
    variants: values.variants.map((variant) => ({ ...variant, sku: '', itemCode: '', slug: '' })),
  };
}
