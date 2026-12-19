/** Inspect or assign stable four-letter prefixes to the current category tree. */
import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import { Category } from "../models/category.model.js";
import { settingsService } from "../services/settings.service.js";

const apply = process.argv.includes("--apply");
const pairs = (value: string): string[] => {
  const letters = value.toUpperCase().replace(/[^A-Z]/g, "");
  const preferred = letters.slice(0, 2).padEnd(2, "X");
  return [preferred, ...Array.from({ length: 676 }, (_, i) =>
    String.fromCharCode(65 + Math.floor(i / 26), 65 + i % 26)).filter((pair) => pair !== preferred)];
};

try {
  await connectDatabase();
  const all = await Category.find({}).sort({ slug: 1 }).lean();
  const byId = new Map(all.map((row) => [String(row._id), row]));
  const used = new Set(all.map((row) => row.itemCodePrefix).filter((code): code is string => Boolean(code)));
  for (const category of all.filter((row) => !row.deletedAt)) {
    let prefix = category.itemCodePrefix;
    if (!prefix) {
      let root = category;
      const seen = new Set<string>();
      while (root.parentCategory) {
        if (seen.has(String(root._id))) throw new Error(`Cycle at ${category.slug}`);
        seen.add(String(root._id));
        const parent = byId.get(String(root.parentCategory));
        if (!parent) throw new Error(`Missing parent for ${category.slug}`);
        root = parent;
      }
      for (const first of pairs(root.name)) {
        for (const second of pairs(category.name)) {
          const candidate = first + second;
          if (!used.has(candidate)) { prefix = candidate; break; }
        }
        if (prefix) break;
      }
      if (!prefix) throw new Error(`No prefix available for ${category.slug}`);
      used.add(prefix);
    }
    if (apply && !category.itemCodePrefix) {
      await settingsService.nextItemCode(String(category._id));
      prefix = (await Category.findById(category._id).select("itemCodePrefix").lean())?.itemCodePrefix;
    }
    process.stdout.write(`${category.slug}\t${prefix}\t${category.itemCodePrefix ? "existing" : apply ? "assigned" : "proposed"}\n`);
  }
  if (!apply) process.stdout.write("Read only. Pass --apply to assign missing prefixes.\n");
} finally {
  await mongoose.disconnect();
}
