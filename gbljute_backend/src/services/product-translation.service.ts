import { Product, type ILocalizedText, type IProduct, type IProductImage } from "../models/product.model.js";
import { SUPPORTED_LOCALES, type LocaleMap } from "../constants/locales.js";
import { buildFieldTranslations, fillLocaleMap, trackTranslationFailures } from "./translation.service.js";
import logger from "../config/logger.js";

const RETRY_MS = 60_000;
const LEASE_MS = 10 * 60_000;

const translateMap = async (map?: ILocalizedText | null) =>
  map && SUPPORTED_LOCALES.some((locale) => Boolean(map[locale]?.trim()))
    ? fillLocaleMap(map as LocaleMap, undefined, "en", map as LocaleMap)
    : undefined;

const translateImages = async (images: Array<string | IProductImage> = []) =>
  Promise.all(images.map(async (image) => typeof image === "string" ? image : {
    ...image,
    altText: await translateMap(image.altText) ?? image.altText,
  }));

export async function runProductTranslationJob(): Promise<boolean> {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + LEASE_MS);
  const product = await Product.findOneAndUpdate(
    {
      translationPending: true,
      $and: [
        { $or: [{ translationRetryAt: { $lte: now } }, { translationRetryAt: { $exists: false } }] },
        { $or: [{ translationLeaseUntil: { $lte: now } }, { translationLeaseUntil: { $exists: false } }] },
      ],
    },
    { $set: { translationLeaseUntil: leaseUntil } },
    // Longest-waiting first: a product that keeps failing moves to the back
    // (its retry time moves forward) instead of blocking newer products.
    { new: true, timestamps: false, sort: { translationRetryAt: 1, _id: 1 } },
  ).lean();
  if (!product) return false;

  const identity = { _id: product._id, updatedAt: product.updatedAt, translationLeaseUntil: leaseUntil };
  try {
    const { value, failed } = await trackTranslationFailures(async () => {
      const current = product.translations;
      const fields = await buildFieldTranslations({
        title: current?.title ?? { en: product.name },
        description: current?.description ?? { en: product.description },
        seoTitle: current?.seoTitle ?? { en: product.name },
        primaryTitle: product.name,
        primaryDescription: product.description,
        existing: current,
      });
      const translations = { ...current, ...fields } as IProduct["translations"];
      const specifications = await translateMap(product.specifications);
      const manufacturer = await translateMap(product.manufacturer);
      const materials = await translateMap(product.materials);
      for (const locale of SUPPORTED_LOCALES) {
        translations[locale] = {
          ...current?.[locale],
          name: fields.title[locale],
          description: fields.description[locale],
          specifications: specifications?.[locale] ?? current?.[locale]?.specifications ?? "",
          manufacturer: manufacturer?.[locale] ?? current?.[locale]?.manufacturer ?? "",
          materials: materials?.[locale] ?? current?.[locale]?.materials ?? "",
        };
      }
      const seo = product.seo ? {
        ...product.seo,
        metaTitle: await translateMap(product.seo.metaTitle) ?? fields.seoTitle,
        metaDescription: await translateMap(product.seo.metaDescription) ?? fields.description,
      } : undefined;
      const variants = await Promise.all((product.variants ?? []).map(async (variant) => ({
        ...variant,
        sizeName: await translateMap(variant.sizeName),
        colorName: await translateMap(variant.colorName),
        title: await translateMap(variant.title),
        description: await translateMap(variant.description),
        specifications: await translateMap(variant.specifications),
        manufacturer: await translateMap(variant.manufacturer),
        materials: await translateMap(variant.materials),
        images: await translateImages(variant.images),
      })));
      const colorGalleries = await Promise.all((product.colorGalleries ?? []).map(async (gallery) => ({
        ...gallery, images: await translateImages(gallery.images),
      })));
      const customization = product.customization ? {
        ...product.customization,
        sides: await Promise.all((product.customization.sides ?? []).map(async (side) => ({
          ...side, label: await translateMap(side.label) ?? side.label,
        }))),
      } : undefined;
      return {
        translations, seo, variants, colorGalleries, customization,
        specifications, manufacturer, materials,
        packagingNotes: await translateMap(product.packagingNotes),
        careInstructions: await translateMap(product.careInstructions),
        images: await translateImages(product.images),
      };
    });
    const result = await Product.updateOne(identity, {
      $set: {
        ...value,
        translationPending: failed,
        translationRetryAt: failed ? new Date(Date.now() + RETRY_MS) : null,
      },
      $unset: { translationLeaseUntil: "" },
      $currentDate: { updatedAt: true },
    }, { timestamps: false });
    if (!result.matchedCount) {
      await Product.updateOne({ _id: product._id, translationLeaseUntil: leaseUntil },
        { $unset: { translationLeaseUntil: "" } }, { timestamps: false });
    }
    return true;
  } catch (error) {
    logger.warn(`Product translation retry scheduled for ${product._id}: ${error instanceof Error ? error.message : String(error)}`);
    await Product.updateOne(identity, {
      $set: { translationPending: true, translationRetryAt: new Date(Date.now() + RETRY_MS) },
      $unset: { translationLeaseUntil: "" },
    }, { timestamps: false });
    return true;
  }
}
