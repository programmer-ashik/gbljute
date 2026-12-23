import {
  AppSettings,
  defaultAppSettings,
  defaultQuotationPdfTemplate,
  defaultCataloguePdfTemplate,
  type ICataloguePdfTemplate,
  type IAppSettings,
  type IQuotationPdfTemplate,
  type IPrintOption,
} from "../models/settings.model.js";
import { Product } from "../models/product.model.js";
import { Category } from "../models/category.model.js";
import { generateItemCode } from "../utils/item-code.js";
import { ApiError } from "../utils/api-error.js";
import { DEFAULT_CONTAINER_CONFIG, type ContainerConfig } from "../utils/container.js";
import { destroyRemovedCloudinaryUrls } from "./upload.service.js";
import { normalizeFxRates } from "../utils/fx.js";

export class SettingsService {
  async get(): Promise<IAppSettings> {
    const existing = await AppSettings.findOne({ key: "default" });
    if (existing) {
      let dirty = false;
      if (!existing.businessMode) {
        existing.businessMode = { b2b: true, b2c: true };
        dirty = true;
      } else {
        if (existing.businessMode.b2b == null) {
          existing.businessMode.b2b = true;
          dirty = true;
        }
        if (existing.businessMode.b2c == null) {
          existing.businessMode.b2c = true;
          dirty = true;
        }
      }
      if (!existing.importConfig?.defaultShippingMethod) {
        existing.importConfig = defaultAppSettings().importConfig;
        dirty = true;
      }
      if (!existing.emailConfig?.quotationSubject) {
        existing.emailConfig = defaultAppSettings().emailConfig;
        dirty = true;
      }
      if (!existing.quotationPdfTemplate?.companyName) {
        existing.quotationPdfTemplate = defaultQuotationPdfTemplate();
        dirty = true;
      }
      const fx = normalizeFxRates(existing.fxRates);
      if (
        !existing.fxRates ||
        existing.fxRates.usdtToEur !== fx.usdtToEur ||
        existing.fxRates.usdPerEur !== fx.usdPerEur ||
        existing.fxRates.gbpPerEur !== fx.gbpPerEur ||
        existing.fxRates.usdtWalletAddress == null
      ) {
        existing.fxRates = {
          ...fx,
          updatedAt: existing.fxRates?.updatedAt,
        };
        dirty = true;
      }
      if (dirty) await existing.save();
      void this.backfillMissingItemCodes();
      return existing;
    }
    return AppSettings.create(defaultAppSettings());
  }

  async updateCataloguePdfTemplate(body: Partial<ICataloguePdfTemplate>) {
    const settings = await this.get();
    settings.cataloguePdfTemplate = { ...defaultCataloguePdfTemplate(), ...settings.cataloguePdfTemplate, ...body };
    await settings.save();
    return settings;
  }

  async updateImportCostMode(importCostMode: "buyer" | "admin-rates") {
    const settings = await this.get();
    settings.importCostMode = importCostMode;
    await settings.save();
    return settings;
  }

  async updatePrintOptions(printOptions: IPrintOption[]) {
    const settings = await this.get();
    settings.printOptions = printOptions;
    settings.markModified("printOptions");
    await settings.save();
    return settings;
  }

  async updatePricing(body: { visibility: "approved" | "public" }) {
    const settings = await this.get();
    settings.pricing = { visibility: body.visibility };
    settings.markModified("pricing");
    await settings.save();
    return settings;
  }

  async updateBusiness(body: { b2b: boolean; b2c: boolean }) {
    const settings = await this.get();
    settings.businessMode = { b2b: body.b2b, b2c: body.b2c };
    await settings.save();
    return settings;
  }

  async updateFxRates(body: {
    usdtToEur?: number;
    usdPerEur?: number;
    gbpPerEur?: number;
    usdtWalletAddress?: string;
  }) {
    const settings = await this.get();
    const current = normalizeFxRates(settings.fxRates);
    settings.fxRates = {
      usdtToEur: body.usdtToEur ?? current.usdtToEur,
      usdPerEur: body.usdPerEur ?? current.usdPerEur,
      gbpPerEur: body.gbpPerEur ?? current.gbpPerEur,
      usdtWalletAddress:
        body.usdtWalletAddress !== undefined
          ? body.usdtWalletAddress.trim()
          : current.usdtWalletAddress,
      updatedAt: new Date(),
    };
    await settings.save();
    return settings;
  }

  async updateContainer(body: {
    twentyFoot?: { length: number; width: number; height: number };
    fortyFoot?: { length: number; width: number; height: number };
    fortyHighCube?: { length: number; width: number; height: number };
    freeSpacePct?: number;
    payloadKg?: { twentyFoot: number; fortyFoot: number; fortyHighCube: number };
  }) {
    const settings = await this.get();
    if (body.twentyFoot) settings.container.twentyFoot = body.twentyFoot;
    if (body.fortyFoot) settings.container.fortyFoot = body.fortyFoot;
    if (body.fortyHighCube) settings.container.fortyHighCube = body.fortyHighCube;
    if (body.freeSpacePct !== undefined) settings.container.freeSpacePct = body.freeSpacePct;
    if (body.payloadKg) settings.container.payloadKg = body.payloadKg;
    await settings.save();
    return settings;
  }

  async updateQuotation(body: {
    prefix?: string;
    autoGenerate?: boolean;
    validDays?: number;
  }) {
    const settings = await this.get();
    if (body.prefix) settings.quotation.prefix = body.prefix.toUpperCase().trim();
    if (body.autoGenerate !== undefined) settings.quotation.autoGenerate = body.autoGenerate;
    if (body.validDays !== undefined) settings.quotation.validDays = body.validDays;
    await settings.save();
    return settings;
  }

  async updateImportLite(body: {
    defaultShippingMethod?: "sea" | "air" | "rail";
    defaultContainer?: "twentyFoot" | "fortyFoot";
    currency?: "USD" | "EUR";
  }) {
    const settings = await this.get();
    settings.importConfig = {
      defaultShippingMethod:
        body.defaultShippingMethod ?? settings.importConfig?.defaultShippingMethod ?? "sea",
      defaultContainer:
        body.defaultContainer ?? settings.importConfig?.defaultContainer ?? "twentyFoot",
      currency: body.currency ?? settings.importConfig?.currency ?? "EUR",
    };
    await settings.save();
    return settings;
  }

  async updateEmailConfig(body: {
    quotationSubject?: string;
    quotationTemplate?: string;
    adminEmail?: string;
  }) {
    const settings = await this.get();
    settings.emailConfig = {
      quotationSubject: body.quotationSubject ?? settings.emailConfig?.quotationSubject ?? "",
      quotationTemplate: body.quotationTemplate ?? settings.emailConfig?.quotationTemplate ?? "",
      adminEmail: body.adminEmail ?? settings.emailConfig?.adminEmail ?? "",
    };
    await settings.save();
    return settings;
  }

  async updateQuotationPdfTemplate(body: Partial<IQuotationPdfTemplate>) {
    const settings = await this.get();
    const current = settings.quotationPdfTemplate ?? defaultQuotationPdfTemplate();
    const previousLogo = current.logoUrl;
    settings.quotationPdfTemplate = {
      ...defaultQuotationPdfTemplate(),
      ...current,
      ...body,
    };
    await settings.save();
    if (body.logoUrl !== undefined) {
      await destroyRemovedCloudinaryUrls([previousLogo], [settings.quotationPdfTemplate.logoUrl]);
    }
    return settings;
  }

  async containerConfig(): Promise<ContainerConfig> {
    const settings = await this.get();
    return {
      twentyFoot: settings.container.twentyFoot,
      fortyFoot: settings.container.fortyFoot,
      fortyHighCube: settings.container.fortyHighCube ?? DEFAULT_CONTAINER_CONFIG.fortyHighCube,
      freeSpacePct: settings.container.freeSpacePct ?? DEFAULT_CONTAINER_CONFIG.freeSpacePct,
      payloadKg: settings.container.payloadKg ?? DEFAULT_CONTAINER_CONFIG.payloadKg,
    };
  }

  async nextItemCode(categoryId?: string) {
    if (!categoryId) throw new ApiError(400, "Choose a category before generating an item code");
    const category = await Category.findById(categoryId);
    if (!category || category.deletedAt) throw new ApiError(404, "Category not found");
    let prefix = category.itemCodePrefix;
    if (!prefix) {
      let root = category;
      const seen = new Set<string>();
      while (root.parentCategory) {
        if (seen.has(String(root._id))) throw new ApiError(400, "Category hierarchy contains a cycle");
        seen.add(String(root._id));
        const parent = await Category.findById(root.parentCategory);
        if (!parent) throw new ApiError(400, "Category parent not found");
        root = parent;
      }
      const pairs = (value: string) => {
        const letters = value.toUpperCase().replace(/[^A-Z]/g, "");
        const preferred = letters.slice(0, 2).padEnd(2, "X");
        const all = Array.from({ length: 26 * 26 }, (_, i) =>
          String.fromCharCode(65 + Math.floor(i / 26), 65 + i % 26));
        return [preferred, ...all.filter((pair) => pair !== preferred)];
      };
      for (const first of pairs(root.name)) {
        for (const second of pairs(category.name)) {
          const candidate = first + second;
          if (await Category.exists({ itemCodePrefix: candidate })) continue;
          try {
            const updated = await Category.findOneAndUpdate(
              { _id: category._id, itemCodePrefix: { $exists: false } },
              { $set: { itemCodePrefix: candidate } },
              { new: true },
            );
            prefix = updated?.itemCodePrefix ?? (await Category.findById(category._id))?.itemCodePrefix;
            if (prefix) break;
          } catch (error) {
            if ((error as { code?: number }).code !== 11000) throw error;
          }
        }
        if (prefix) break;
      }
      if (!prefix) throw new ApiError(409, "No category item code prefix is available");
    }
    const latest = await Product.findOne({ itemCode: new RegExp(`^${prefix}-[0-9]{3}(?:-[A-Z]{2})?$`, "i") })
      .sort({ itemCode: -1 }).select("itemCode").lean();
    const lastSeq = latest?.itemCode ? Number(String(latest.itemCode).slice(5, 8)) : 0;
    return generateItemCode({ categoryCode: prefix.slice(0, 2), itemCode: prefix.slice(2), lastSeq });
  }

  private backfillInFlight?: Promise<void>;

  backfillMissingItemCodes(): Promise<void> {
    if (!this.backfillInFlight) {
      this.backfillInFlight = this.runItemCodeBackfill().finally(() => {
        this.backfillInFlight = undefined;
      });
    }
    return this.backfillInFlight;
  }

  private async runItemCodeBackfill() {
    await Product.updateMany(
      { $or: [{ isB2C: { $exists: false } }, { isB2C: null }] },
      { $set: { isB2C: true } },
    );
    const missing = await Product.find({
      $or: [{ itemCode: { $exists: false } }, { itemCode: null }, { itemCode: "" }],
    })
      .select("_id category sku")
      .limit(300)
      .lean();
    for (const product of missing) {
      let code = String(product.sku || "")
        .trim()
        .toUpperCase();
      if (!code) {
        try {
          code = await this.nextItemCode(String(product.category ?? ""));
        } catch {
          continue;
        }
      }
      try {
        await Product.updateOne({ _id: product._id }, { $set: { itemCode: code } });
      } catch {
        try {
          const fallback = await this.nextItemCode(String(product.category ?? ""));
          await Product.updateOne({ _id: product._id }, { $set: { itemCode: fallback } });
        } catch {
          /* unique collisions are skipped */
        }
      }
    }
  }
}

export const settingsService = new SettingsService();
