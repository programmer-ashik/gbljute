import { CatalogueDesignModel } from "../models/catalogue-design.model.js";
import { ApiError } from "../utils/api-error.js";
import logger from "../config/logger.js";
import {
  catalogueDesignSchema,
  defaultCatalogueDesign,
  mergeWithDefaults,
  normalizeDesign,
  type CatalogueDesign,
} from "../validations/catalogue-design.validation.js";

const HISTORY_LIMIT = 5;

/** Turn any stored or submitted value into a complete, valid design (falls back to defaults). */
export function resolveDesign(raw: unknown): CatalogueDesign {
  const merged = mergeWithDefaults(defaultCatalogueDesign(), raw);
  const parsed = catalogueDesignSchema.safeParse(merged);
  if (!parsed.success) {
    logger.warn(`Stored catalogue design is invalid, using defaults: ${parsed.error.issues[0]?.message ?? "unknown"}`);
    return defaultCatalogueDesign();
  }
  return normalizeDesign(parsed.data);
}

export async function readCatalogueDesign(): Promise<CatalogueDesign> {
  const row = await CatalogueDesignModel.findOne({ key: "default" }).select("design").lean();
  return resolveDesign(row?.design);
}

export async function readCatalogueDesignAdmin() {
  const row = await CatalogueDesignModel.findOne({ key: "default" }).select("design history updatedAt").lean();
  return {
    design: resolveDesign(row?.design),
    defaults: defaultCatalogueDesign(),
    updatedAt: row?.updatedAt ?? null,
    history: (row?.history ?? []).map((entry, index) => ({ index, savedAt: entry.savedAt, savedBy: entry.savedBy ?? null })),
  };
}

export async function saveCatalogueDesign(input: CatalogueDesign, userId?: string) {
  const design = normalizeDesign(catalogueDesignSchema.parse(input));
  const current = await CatalogueDesignModel.findOne({ key: "default" }).select("design updatedAt updatedBy").lean();
  const history = current
    ? [{ design: current.design, savedAt: current.updatedAt ?? new Date(), savedBy: current.updatedBy }]
    : [];
  await CatalogueDesignModel.findOneAndUpdate(
    { key: "default" },
    {
      $set: { design, ...(userId ? { updatedBy: userId } : {}) },
      ...(history.length ? { $push: { history: { $each: history, $position: 0, $slice: HISTORY_LIMIT } } } : {}),
    },
    { upsert: true, new: true },
  );
  return readCatalogueDesignAdmin();
}

/** Put a previous version back as the live design (the current one goes into history). */
export async function restoreCatalogueDesign(index: number, userId?: string) {
  const row = await CatalogueDesignModel.findOne({ key: "default" }).select("history").lean();
  const entry = row?.history?.[index];
  if (!entry) throw new ApiError(404, "Saved version not found", "VERSION_NOT_FOUND");
  return saveCatalogueDesign(resolveDesign(entry.design), userId);
}
