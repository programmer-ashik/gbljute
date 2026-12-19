/** Queue a non-destructive translation refresh while preserving existing manual locale values. */
import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import { Product } from "../models/product.model.js";
import { SUPPORTED_LOCALES } from "../constants/locales.js";
import { runProductTranslationJob } from "../services/product-translation.service.js";

const apply = process.argv.includes("--apply");
const processNow = process.argv.includes("--process");

try {
  await connectDatabase();
  const total = await Product.countDocuments();
  const example = await Product.findOne({ itemCode: "JULA-001" })
    .select("itemCode translations.title translations.description translations.seoTitle")
    .lean();
  const localeState = example ? Object.fromEntries(SUPPORTED_LOCALES.map((locale) => [locale, {
    title: Boolean(example.translations?.title?.[locale]),
    titleDistinct: locale === "en" || example.translations?.title?.[locale] !== example.translations?.title?.en,
    description: Boolean(example.translations?.description?.[locale]),
    descriptionDistinct: locale === "en" || example.translations?.description?.[locale] !== example.translations?.description?.en,
    seoTitle: Boolean(example.translations?.seoTitle?.[locale]),
    seoTitleDistinct: locale === "en" || example.translations?.seoTitle?.[locale] !== example.translations?.seoTitle?.en,
  }])) : null;
  process.stdout.write(JSON.stringify({ total, jula001: localeState, mode: apply ? "apply" : "dry-run" }) + "\n");
  if (apply) {
    const result = await Product.updateMany({}, {
      $set: { translationPending: true, translationRetryAt: new Date() },
      $unset: { translationLeaseUntil: "" },
    }, { timestamps: false });
    process.stdout.write(`Queued ${result.matchedCount} products for background translation.\n`);
  }
  if (processNow) {
    let processed = 0;
    while (processed < total && await runProductTranslationJob()) processed += 1;
    const pending = await Product.countDocuments({ translationPending: true });
    process.stdout.write(JSON.stringify({ processed, pending }) + "\n");
    if (pending > 0) process.exitCode = 2;
  }
} finally {
  await mongoose.disconnect();
}
