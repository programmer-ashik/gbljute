/**
 * Lists Cloudinary files in our folder that nothing in the database uses. Read only: it
 * never deletes. Run it where the live database is configured (the VPS):
 *
 *   npm run media:unused
 *
 * The Cloudinary account is shared with other projects, so files outside CLOUDINARY_FOLDER
 * are never listed.
 */
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import "../models/visit.model.js";
import "../models/catalog-event.model.js";
import "../models/stock-history.model.js";
import "../models/notification-log.model.js";
import "../models/catalogue-template-image.model.js";
import "../models/catalogue-manual-pdf.model.js";
import { mediaInUse } from "../services/media-usage.service.js";

type Asset = { public_id: string; bytes: number; created_at: string; secure_url: string };

async function main() {
  const folder = env.CLOUDINARY_FOLDER?.trim();
  if (!folder) throw new Error("CLOUDINARY_FOLDER is not set");
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  const assets: Asset[] = [];
  for (const resourceType of ["image", "raw", "video"]) {
    let cursor: string | undefined;
    do {
      const page = await cloudinary.api.resources({
        resource_type: resourceType, type: "upload", prefix: `${folder}/`, max_results: 500, next_cursor: cursor,
      });
      assets.push(...(page.resources as Asset[]));
      cursor = page.next_cursor;
    } while (cursor);
  }
  await mongoose.connect(env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  const products = await mongoose.connection.db!.collection("products").countDocuments();
  const used = await mediaInUse(assets.map((asset) => asset.public_id));
  const unused = assets.filter((asset) => !used.has(asset.public_id));
  const mb = (list: Asset[]) => (list.reduce((sum, asset) => sum + asset.bytes, 0) / 1e6).toFixed(1);
  console.log(`Database ${mongoose.connection.name}: ${products} products. Check that this is the live shop.`);
  console.log(`${folder}/: ${assets.length} files (${mb(assets)} MB), ${unused.length} unused (${mb(unused)} MB)`);
  for (const asset of unused) {
    console.log([asset.created_at.slice(0, 10), `${Math.round(asset.bytes / 1000)} kB`, asset.secure_url].join("\t"));
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
