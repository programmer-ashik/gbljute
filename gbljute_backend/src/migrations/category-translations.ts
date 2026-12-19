import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import { Category } from "../models/category.model.js";
import { runCategoryTranslationJob } from "../services/category-translation.service.js";

const apply = process.argv.includes("--apply");
const processNow = process.argv.includes("--process");

try {
  await connectDatabase();
  const total = await Category.countDocuments();
  const pending = await Category.countDocuments({ translationPending: true });
  process.stdout.write(
    JSON.stringify({ total, pending, mode: apply ? "apply" : "dry-run" }) + "\n",
  );
  if (apply) {
    const result = await Category.updateMany({}, {
      $set: { translationPending: true, translationRetryAt: new Date() },
      $unset: { translationLeaseUntil: "" },
    }, { timestamps: false });
    process.stdout.write(
      `Queued ${result.matchedCount} categories for background translation.\n`,
    );
  }
  if (processNow) {
    let processed = 0;
    while (processed < total && await runCategoryTranslationJob()) processed += 1;
    const remaining = await Category.countDocuments({ translationPending: true });
    process.stdout.write(JSON.stringify({ processed, pending: remaining }) + "\n");
    if (remaining > 0) process.exitCode = 2;
  }
} finally {
  await mongoose.disconnect();
}
