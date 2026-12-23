import {
  ImportCostConfig,
  defaultImportCostConfig,
  type IDutyRate,
  type IImportCostConfig,
} from "../models/import-cost.model.js";
import { settingsService } from "./settings.service.js";
import { ApiError } from "../utils/api-error.js";
import {
  calculateLandedCost,
  lookupDuty,
  type ContainerType,
  type ShippingMethod,
} from "../utils/landed-cost.js";
import { calculateContainerLoad, containerCbm } from "../utils/container.js";

export class ImportCostService {
  async get(): Promise<IImportCostConfig> {
    const existing = await ImportCostConfig.findOne({ key: "default" });
    // An empty duty table stays empty: the admin may remove every rate.
    if (existing) return existing;
    return ImportCostConfig.create(defaultImportCostConfig());
  }

  async update(body: Partial<IImportCostConfig> & Record<string, unknown>, userId?: string) {
    const doc = await this.get();
    const assignable = [
      "freeSpacePercentage",
      "defaultCurrency",
      "vatRate",
      "insurancePercentage",
      "handlingFee",
      "documentationFee",
      "agentCommission",
      "seaFreightTwenty",
      "seaFreightForty",
      "airFreightPerCbm",
      "railFreightPerCbm",
    ] as const;
    for (const key of assignable) {
      if (body[key] !== undefined) {
        (doc as unknown as Record<string, unknown>)[key] = body[key];
      }
    }
    // Saving any rate counts as reviewing the rates; only reviewed rates are ever used.
    if (assignable.some((key) => body[key] !== undefined)) {
      doc.ratesReviewedAt = new Date();
      if (userId) doc.ratesReviewedBy = userId as unknown as IImportCostConfig["ratesReviewedBy"];
    }
    if (body.containerTypes) doc.containerTypes = body.containerTypes as IImportCostConfig["containerTypes"];
    if (body.customsDutyRates) doc.customsDutyRates = body.customsDutyRates as IDutyRate[];
    if (userId) doc.updatedBy = userId as unknown as IImportCostConfig["updatedBy"];
    await doc.save();
    return doc;
  }

  async upsertDuty(rate: IDutyRate, userId?: string) {
    const doc = await this.get();
    const code = rate.hsCode.replace(/\s+/g, "").toUpperCase();
    const next = [...doc.customsDutyRates];
    const index = next.findIndex((item) => item.hsCode === code);
    const row = { ...rate, hsCode: code };
    if (index >= 0) next[index] = row;
    else next.push(row);
    doc.customsDutyRates = next;
    if (userId) doc.updatedBy = userId as unknown as IImportCostConfig["updatedBy"];
    await doc.save();
    return doc;
  }

  async removeDuty(hsCode: string) {
    const doc = await this.get();
    const code = hsCode.replace(/\s+/g, "").toUpperCase();
    doc.customsDutyRates = doc.customsDutyRates.filter((item) => item.hsCode !== code);
    await doc.save();
    return doc;
  }

  async searchHs(search?: string) {
    const doc = await this.get();
    if (!search) return doc.customsDutyRates;
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    return doc.customsDutyRates.filter(
      (item) => rx.test(item.hsCode) || rx.test(item.description || ""),
    );
  }

  async dutyFor(hsCode: string) {
    const doc = await this.get();
    const percentage = lookupDuty(hsCode, doc.customsDutyRates);
    const match = doc.customsDutyRates.find(
      (item) => item.hsCode === hsCode.replace(/\s+/g, "").toUpperCase(),
    );
    if (!match && percentage === 0) {
      throw new ApiError(404, "HS code not found");
    }
    return match ?? { hsCode: hsCode.toUpperCase(), dutyPercentage: percentage, description: "" };
  }

  ratesFrom(doc: IImportCostConfig) {
    return {
      vatRate: doc.vatRate,
      insurancePercentage: doc.insurancePercentage,
      handlingFee: doc.handlingFee,
      documentationFee: doc.documentationFee,
      agentCommission: doc.agentCommission,
      seaFreightTwenty: doc.seaFreightTwenty,
      seaFreightForty: doc.seaFreightForty,
      airFreightPerCbm: doc.airFreightPerCbm,
      railFreightPerCbm: doc.railFreightPerCbm,
    };
  }

  async ratesReviewed(): Promise<boolean> {
    return Boolean((await this.get()).ratesReviewedAt);
  }

  /** Admin rates apply only when the admin chose them for quotations and has reviewed them. */
  async adminRatesActive(): Promise<boolean> {
    const settings = await settingsService.get();
    return settings.importCostMode === "admin-rates" && (await this.ratesReviewed());
  }

  async calculate(body: {
    fobPrice: number;
    quantity: number;
    cbm: number;
    shippingMethod?: ShippingMethod;
    containerType?: ContainerType;
    hsCode?: string;
    currency?: "USD" | "EUR";
    cbmPerBox?: number;
  }) {
    const doc = await this.get();
    const settings = await settingsService.containerConfig();
    const dutyPercentage = lookupDuty(body.hsCode, doc.customsDutyRates);
    const shippingMethod = body.shippingMethod ?? "sea";
    const containerType = body.containerType ?? "twentyFoot";
    const landed = calculateLandedCost({
      fobPrice: body.fobPrice,
      quantity: body.quantity,
      cbm: body.cbm,
      shippingMethod,
      containerType,
      hsCode: body.hsCode,
      dutyPercentage,
      currency: body.currency ?? doc.defaultCurrency,
      rates: this.ratesFrom(doc),
    });
    const fill = calculateContainerLoad({
      totalCBM: body.cbm,
      containerType,
      freeSpace: doc.freeSpacePercentage,
      cbmPerBox: body.cbmPerBox,
      config: {
        twentyFoot: settings.twentyFoot,
        fortyFoot: settings.fortyFoot,
        freeSpacePct: doc.freeSpacePercentage,
      },
    });
    return { ...landed, container: fill };
  }

  async containerCapacity(body: {
    totalCBM: number;
    containerType?: ContainerType;
    cbmPerBox?: number;
  }) {
    const doc = await this.get();
    const settings = await settingsService.containerConfig();
    const containerType = body.containerType ?? "twentyFoot";
    return calculateContainerLoad({
      totalCBM: body.totalCBM,
      containerType,
      freeSpace: doc.freeSpacePercentage,
      cbmPerBox: body.cbmPerBox,
      config: {
        twentyFoot: settings.twentyFoot,
        fortyFoot: settings.fortyFoot,
        freeSpacePct: doc.freeSpacePercentage,
      },
    });
  }

  dimsCbm() {
    return {
      twenty: containerCbm,
    };
  }
}

export const importCostService = new ImportCostService();
