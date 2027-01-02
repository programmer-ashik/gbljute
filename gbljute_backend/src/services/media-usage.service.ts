import mongoose from "mongoose";

/** Logs and binary stores: they hold no image links, and some are large. */
const SKIPPED_MODELS = [
  "Visit",
  "CatalogEvent",
  "StockHistory",
  "NotificationLog",
  "CatalogueTemplateImage",
  "CatalogueManualPdf",
];

/** Which of these Cloudinary public ids appear anywhere in the documents. */
export async function publicIdsIn(publicIds: Iterable<string>, docs: AsyncIterable<unknown> | Iterable<unknown>): Promise<Set<string>> {
  const waiting = new Map([...publicIds].map((id) => [id, [...new Set([id, encodeURI(id)])]]));
  const found = new Set<string>();
  if (!waiting.size) return found;
  for await (const doc of docs) {
    const text = JSON.stringify(doc);
    for (const [id, forms] of waiting) {
      if (!forms.some((form) => text.includes(form))) continue;
      found.add(id);
      waiting.delete(id);
    }
    if (!waiting.size) break;
  }
  return found;
}

/**
 * Public ids that something in the database still uses: another product (duplicates share
 * photos), a quotation line, a category, a banner, saved catalogue designs and so on.
 * Throws when the database cannot be read, so callers never delete on a guess.
 */
export async function mediaInUse(publicIds: Iterable<string>): Promise<Set<string>> {
  const ids = new Set(publicIds);
  const used = new Set<string>();
  if (!ids.size) return used;
  const db = mongoose.connection.db;
  if (!db) throw new Error("Database is not connected");
  const skipped = new Set(
    SKIPPED_MODELS.flatMap((name) => (mongoose.models[name] ? [mongoose.models[name].collection.name] : [])),
  );
  const collections = await db.listCollections({ type: "collection" }, { nameOnly: true }).toArray();
  for (const { name } of collections) {
    if (name.startsWith("system.") || skipped.has(name)) continue;
    const left = [...ids].filter((id) => !used.has(id));
    if (!left.length) break;
    for (const id of await publicIdsIn(left, db.collection(name).find({}))) used.add(id);
  }
  return used;
}
