/**
 * Recount every product's averageRating and totalReviews from the reviews collection.
 * Safe to run more than once. Uses MONGODB_URI from .env.
 *
 *   npm run reviews:resync            # write the corrected numbers
 *   npm run reviews:resync -- --dry   # only list what would change
 */
import "dotenv/config";
import mongoose from "mongoose";
import { Product } from "../models/product.model.js";
import { Review } from "../models/review.model.js";

const dryRun = process.argv.includes("--dry");

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri);

  const stats = await Review.aggregate<{ _id: mongoose.Types.ObjectId; total: number; average: number }>([
    { $group: { _id: "$product", total: { $sum: 1 }, average: { $avg: "$rating" } } },
  ]);
  const byProduct = new Map(stats.map((row) => [String(row._id), row]));

  const products = await Product.find({}, { averageRating: 1, totalReviews: 1, slug: 1 }).lean();
  let changed = 0;
  for (const product of products) {
    const row = byProduct.get(String(product._id));
    const totalReviews = row?.total ?? 0;
    const averageRating = row ? Number(row.average.toFixed(2)) : 0;
    if (product.totalReviews === totalReviews && product.averageRating === averageRating) continue;
    changed += 1;
    console.log(
      `${product.slug ?? product._id}: ${product.totalReviews ?? 0} → ${totalReviews} reviews, ` +
        `${product.averageRating ?? 0} → ${averageRating} average`,
    );
    if (!dryRun) {
      await Product.updateOne({ _id: product._id }, { $set: { averageRating, totalReviews } });
    }
  }
  console.log(`${changed} of ${products.length} products ${dryRun ? "would change" : "updated"}.`);
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
