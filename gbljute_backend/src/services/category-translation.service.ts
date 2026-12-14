import { Category, type ICategoryTranslations } from "../models/category.model.js";
import { SUPPORTED_LOCALES } from "../constants/locales.js";
import {
  fillLocaleMap,
  trackTranslationFailures,
} from "./translation.service.js";
import logger from "../config/logger.js";

const RETRY_MS = 60_000;
const LEASE_MS = 10 * 60_000;

export async function runCategoryTranslationJob(): Promise<boolean> {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + LEASE_MS);
  const category = await Category.findOneAndUpdate(
    {
      translationPending: true,
      $and: [
        {
          $or: [
            { translationRetryAt: { $lte: now } },
            { translationRetryAt: { $exists: false } },
          ],
        },
        {
          $or: [
            { translationLeaseUntil: { $lte: now } },
            { translationLeaseUntil: { $exists: false } },
          ],
        },
      ],
    },
    { $set: { translationLeaseUntil: leaseUntil } },
    { new: true, timestamps: false },
  ).lean();
  if (!category) return false;

  const identity = {
    _id: category._id,
    updatedAt: category.updatedAt,
    translationLeaseUntil: leaseUntil,
  };

  try {
    const { value, failed } = await trackTranslationFailures(async () => {
      const current = category.translations;
      const name = await fillLocaleMap(
        current
          ? Object.fromEntries(
              SUPPORTED_LOCALES.map((locale) => [
                locale,
                current[locale]?.name,
              ]),
            )
          : { en: category.name },
        category.name,
        "en",
        current
          ? Object.fromEntries(
              SUPPORTED_LOCALES.map((locale) => [
                locale,
                current[locale]?.name,
              ]),
            )
          : undefined,
      );
      const description = await fillLocaleMap(
        current
          ? Object.fromEntries(
              SUPPORTED_LOCALES.map((locale) => [
                locale,
                current[locale]?.description,
              ]),
            )
          : { en: category.description },
        category.description,
        "en",
        current ? Object.fromEntries(
          SUPPORTED_LOCALES.map((locale) => [locale, current[locale]?.description]),
        ) : undefined,
      );
      const translations = {} as ICategoryTranslations;
      for (const locale of SUPPORTED_LOCALES) {
        translations[locale] = {
          name: name[locale],
          description: description[locale],
        };
      }
      return translations;
    });

    const result = await Category.updateOne(identity, {
      $set: {
        translations: value,
        translationPending: failed,
        translationRetryAt: failed ? new Date(Date.now() + RETRY_MS) : null,
      },
      $unset: { translationLeaseUntil: "" },
      $currentDate: { updatedAt: true },
    }, { timestamps: false });
    if (!result.matchedCount) {
      await Category.updateOne(
        { _id: category._id, translationLeaseUntil: leaseUntil },
        { $unset: { translationLeaseUntil: "" } },
        { timestamps: false },
      );
    }
    return true;
  } catch (error) {
    logger.warn(
      `Category translation retry scheduled for ${category._id}: ${error instanceof Error ? error.message : String(error)}`,
    );
    await Category.updateOne(identity, {
      $set: {
        translationPending: true,
        translationRetryAt: new Date(Date.now() + RETRY_MS),
      },
      $unset: { translationLeaseUntil: "" },
    }, { timestamps: false });
    return true;
  }
}
