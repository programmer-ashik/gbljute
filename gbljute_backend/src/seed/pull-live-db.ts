/**
 * Copy the live database into a local development database.
 *
 *   npm run db:pull-live            dry run: compares collection counts, changes nothing
 *   npm run db:pull-live -- --apply replaces every local collection with the live copy
 *
 * Source: LIVE_MONGODB_URI (only read: listCollections, listIndexes, find).
 * Target: MONGODB_URI, which must point at a MongoDB on this machine.
 */
import "dotenv/config";
import mongoose from "mongoose";

const { MongoClient } = mongoose.mongo;
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);
const BATCH = 1000;

const redact = (text: string) => text.replace(/\/\/[^@/]*@/g, "//<credentials>@");

function hostsOf(uri: string): string[] {
  const match = uri.match(/^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)/);
  if (!match) throw new Error("Unrecognised MongoDB URI");
  return match[1].split(",").map((h) => h.replace(/:\d+$/, "").toLowerCase());
}

async function counts(db: mongoose.mongo.Db) {
  const names = (await db.listCollections({ type: "collection" }, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((n) => !n.startsWith("system."));
  const out: Record<string, number> = {};
  for (const n of names.sort()) out[n] = await db.collection(n).estimatedDocumentCount();
  return out;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const source = process.env.LIVE_MONGODB_URI;
  const target = process.env.MONGODB_URI;

  if (process.env.NODE_ENV === "production") throw new Error("Refusing to run with NODE_ENV=production");
  if (!source) throw new Error("Set LIVE_MONGODB_URI in .env to the live database URI");
  if (!target) throw new Error("MONGODB_URI is not set");
  if (source === target) throw new Error("LIVE_MONGODB_URI and MONGODB_URI are the same database");
  const targetHosts = hostsOf(target);
  if (target.startsWith("mongodb+srv:") || !targetHosts.every((h) => LOCAL_HOSTS.has(h))) {
    throw new Error(`MONGODB_URI must point at this machine, got ${targetHosts.join(",")}`);
  }

  const src = await new MongoClient(source, { readPreference: "secondaryPreferred" }).connect();
  const dst = await new MongoClient(target).connect();
  try {
    const sdb = src.db();
    const ddb = dst.db();
    console.log(`Live:  ${sdb.databaseName} on ${hostsOf(source).join(",")}`);
    console.log(`Local: ${ddb.databaseName} on ${targetHosts.join(",")}`);

    const live = await counts(sdb);
    const local = await counts(ddb);
    for (const name of Object.keys({ ...live, ...local }).sort()) {
      console.log(`  ${name.padEnd(28)} live ${String(live[name] ?? "-").padStart(7)}  local ${String(local[name] ?? "-").padStart(7)}`);
    }
    if (!apply) {
      console.log("\nDry run only. Re-run with -- --apply to replace the local collections listed under live.");
      return;
    }

    const collections = (await sdb.listCollections({ type: "collection" }).toArray()).filter(
      (c) => !c.name.startsWith("system."),
    );
    for (const col of collections) {
      const docs = await sdb.collection(col.name).find({}).toArray();
      const indexes = (await sdb.collection(col.name).listIndexes().toArray()).filter((i) => i.name !== "_id_");
      await ddb.collection(col.name).drop().catch(() => undefined);
      await ddb.createCollection(col.name, ("options" in col ? col.options : {}) ?? {});
      for (let i = 0; i < docs.length; i += BATCH) {
        await ddb.collection(col.name).insertMany(docs.slice(i, i + BATCH));
      }
      for (const { v: _v, ns: _ns, key, ...options } of indexes) {
        await ddb.collection(col.name).createIndex(key, options);
      }
      console.log(`Copied ${col.name}: ${docs.length} documents, ${indexes.length} indexes`);
    }

    const after = await counts(ddb);
    const mismatched = collections.filter((c) => after[c.name] !== live[c.name]).map((c) => c.name);
    if (mismatched.length) {
      console.warn(`Counts differ (live may have changed during the copy): ${mismatched.join(", ")}`);
      process.exitCode = 1;
    } else {
      console.log(`Done: ${collections.length} collections match the live counts.`);
    }
  } finally {
    await src.close();
    await dst.close();
  }
}

main().catch((error: Error) => {
  console.error(redact(error.message));
  process.exit(1);
});
