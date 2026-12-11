import "dotenv/config";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import mongoose from "mongoose";
import { categoryPath, familyOf, type PlacementNode } from "../constants/product-families.js";

async function review() {
  if (!process.env.MONGODB_URI) throw new Error("No configured database");
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 8000 });
  const db = mongoose.connection;
  const rows = await db.collection("categories").find({}, { projection: { slug: 1, name: 1, parentCategory: 1, isActive: 1, deletedAt: 1 } }).toArray();
  const nodes = new Map(rows.map(row => [String(row._id), row as unknown as PlacementNode]));
  const reviewList = [];
  const decor = /decor|décor|basket|planter|organizer|organiser|tableware|placemat|coaster|storage|hamper|cesta|maceta|mantel|cesto|trivet|lampshade|wall.hanging|table.runner|tabletop|tray|vase/i;
  const mixed = /seagrass|sea grass|hierba marina/i;
  const classified = [];
  const fixtures = [];
  let scanned = 0;
  for await (const product of db.collection("products").find({}, { projection: {
    name: 1, category: 1, subcategory: 1, secondaryCategoryIds: 1, sku: 1, itemCode: 1,
    description: 1, materials: 1, translations: 1, "variants.sku": 1, "variants.materials": 1,
  } })) {
    scanned++;
    fixtures.push({ _id:product._id, category:product.category, subcategory:product.subcategory,
      secondaryCategoryIds:product.secondaryCategoryIds, variants:product.variants?.map((v: { sku?: string }) => ({ sku:v.sku })) });

    const primary = String(product.subcategory || product.category);
    const path = categoryPath(primary, nodes);
    const family = familyOf(path);
    const rawCategories = [primary, String(product.category), ...(product.secondaryCategoryIds ?? []).map(String)]
      .map(id => nodes.get(id)?.slug || id);
    const text = JSON.stringify([rawCategories, path.map(n => n.slug), product.name, product.description, product.translations, product.materials, product.variants]);
    const materials = JSON.stringify([product.materials, product.translations?.en?.materials, product.variants?.map((v: { materials?: unknown }) => v.materials)]);
    let reason;
    if (!path.length) reason = "Missing, hidden or inconsistent category ancestry; review classification";
    else if (family === "jute-home-decor" || family === "seagrass-home-decor") {
      if ((family === "jute-home-decor" && mixed.test(materials)) ||
        (family === "seagrass-home-decor" && /jute|yute/i.test(materials) && !mixed.test(materials)))
        reason = "Material evidence and assigned decor family need confirmation";
    } else if (family && decor.test(String(product.name)) && !/bag|tote|rug|mat|bolso|alfombra/i.test(String(product.name))) {
      reason = "Decor product title outside a canonical decor family";
    } else if (!family && decor.test(text)) reason = "Decor evidence outside a canonical decor family";
    else if (!family) reason = "Unclassified legacy item; rule out home decor";
    if (reason) reviewList.push({ id: String(product._id), name: product.name, itemCode: product.itemCode, sku: product.sku,
      categories:rawCategories, reason });
    else classified.push({ id:String(product._id), itemCode:product.itemCode, name:product.name, family });
  }
  const fingerprint = createHash("sha256");
  for (const name of ["products", "categories"]) {
    fingerprint.update(name);
    for await (const doc of db.collection(name).find().sort({ _id:1 })) {
      fingerprint.update(mongoose.mongo.BSON.EJSON.stringify(doc, { relaxed:false }));
    }
  }
  const file = process.argv.find(arg => arg.startsWith("--fixture="))?.slice(10);
  if (file) await writeFile(file, mongoose.mongo.BSON.EJSON.stringify({ categories: rows.map(({name, ...row}) => row), products:fixtures }),
    { mode:0o600, flag:"wx" });
  console.log(JSON.stringify({ scanned, categoryCount:rows.length, fingerprint:fingerprint.digest("hex"), canonicalFamilies: rows.filter(row => ["bags","tote-bags","rugs","seagrass-home-decor","jute-home-decor"].includes(row.slug)).map(row => ({slug:row.slug,id:String(row._id),active:row.isActive})), reviewList, classified }, null, 2));
}
review().catch(error => { console.error("Inventory unavailable:", error.name); process.exitCode = 1; }).finally(() => mongoose.disconnect());
