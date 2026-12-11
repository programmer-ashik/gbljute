import "dotenv/config";
import mongoose from "mongoose";
import { reservedSkuKeys } from "../utils/sku-identity.js";
import { families } from "../constants/product-families.js";

// Use the native collection so a dry run never creates collections or indexes.
async function migrate() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required");
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
  const categories = mongoose.connection.collection("categories");
  const apply = process.argv.includes("--apply");
  const products = mongoose.connection.collection("products");
  const owners = new Map<string, string>();
  const identityRows = () => products.find({}, { projection: { variants: 1, reservedSkus: 1 } });
  for await (const product of identityRows()) {
    const keys = reservedSkuKeys(product.reservedSkus ?? [], (product.variants ?? []).map((v: { sku: string }) => v.sku));
    for (const key of keys) {
      if (owners.has(key)) throw new Error("SKU conflict requires review: " + key);
      owners.set(key, String(product._id));
    }
  }
  console.log("Reserved SKU identities checked:", owners.size);
  for (const family of families) {
    const existing = await categories.findOne({ slug: family.slug });
    if (existing?.deletedAt || existing?.isActive === false) {
      throw new Error("Review inactive canonical category before applying: " + family.slug);
    }
  }
  if (apply) {
    await products.createIndex({ reservedSkus: 1 }, { name: "unique_reserved_sku", unique: true,
      partialFilterExpression: { reservedSkus: { $type: "string" } } });
    for await (const row of identityRows()) {
      const keys = reservedSkuKeys(row.reservedSkus ?? [], (row.variants ?? []).map((v: { sku: string }) => v.sku));
      if (!keys.length || JSON.stringify(keys) === JSON.stringify(row.reservedSkus)) continue;
      const updated = await products.updateOne({ _id: row._id, variants: row.variants,
        reservedSkus: row.reservedSkus ?? { $exists: false } }, { $set: { reservedSkus: keys } });
      if (!updated.matchedCount) throw new Error("Concurrent variant change; rerun the migration");
    }
  }
  for (const [sortOrder, family] of families.entries()) {
    const existing = await categories.findOne({ slug: family.slug });
    const action = !existing ? "insert" : existing.attributeDefinitions === undefined ? "add definitions" : "keep";
    console.log(family.slug, action, existing?._id?.toString() ?? "");
    if (!apply || action === "keep") continue;
    if (existing) {
      await categories.updateOne({ _id: existing._id, attributeDefinitions: { $exists: false } },
        { $set: { attributeDefinitions: family.fields } });
    } else {
      const now = new Date();
      await categories.updateOne({ slug: family.slug }, { $setOnInsert: {
        name: family.name, slug: family.slug, parentCategory: null, description: "",
        translations: { en: { name: family.name }, es: { name: family.es } },
        isActive: true, deletedAt: null, sortOrder, attributeDefinitions: family.fields,
        createdAt: now, updatedAt: now,
      } }, { upsert: true });
    }
  }
}
migrate().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
