import mongoose from "mongoose";
import { Quotation, type IQuotation, type IQuotationItem } from "../models/quotation.model.js";
import { LEGACY_STATUS, LOCKED_STATUSES, normalizeStatus } from "../utils/quotation-workflow.js";

/** A line's product id, whether or not the product was populated. */
const productIdOf = (product: unknown): string =>
  String((product as { _id?: unknown } | null)?._id ?? product);
import { User } from "../models/user.model.js";
import { Product } from "../models/product.model.js";
import { ApiError } from "../utils/api-error.js";
import { totalCbm } from "../utils/cbm.js";
import { formatQuotationNumber } from "../utils/quotation-number.js";
import { settingsService } from "./settings.service.js";
import { importCostService } from "./import-cost.service.js";
import { resolveUnitPrice } from "../utils/pricing.js";
import { productQuoteSnapshot } from "../utils/product-quote.js";
import { defaultQuotationPdfTemplate } from "../models/settings.model.js";
import { env } from "../config/env.js";
import { buildQuotationPdf } from "./quotation-pdf.service.js";
import { setContentsSummary } from "../utils/set-contents.js";
import { emailService } from "./email.service.js";
import { randomUUID } from "node:crypto";
import { normalizeCustomSpec, type CustomSpecInput } from "../utils/customization.js";
import { roundMoney } from "../utils/pricing.js";
import { cartonCbm, cartonsFor, productCartonOptions } from "../utils/carton.js";
import { portChargeLines, type ContainerPlan } from "../utils/port-charges.js";
import { portService } from "./port.service.js";

type IncomingItem = {
  product: string;
  quantity: number;
  unitType?: "piece" | "set" | "dozen";
  unitPrice?: number;
  notes?: string;
  variant?: IQuotationItem["variant"];
  customDesign?: IQuotationItem["customDesign"];
  lineId?: string;
  customSpec?: CustomSpecInput;
  /** The carton option chosen for this line (the product's default when missing). */
  cartonKey?: string;
};

/** The loading port and container plan a quotation is for. */
type ShipmentChoice = { portId?: string | null; containerPlan?: ContainerPlan | null };

/** The product's own variant for a quote line: by SKU, else by size, colour and grammage. */
const findVariant = (
  variants: Array<{ sku?: string; size?: string; color?: string; weight?: number; price?: number }> | undefined,
  wanted: IQuotationItem["variant"],
) => {
  if (!wanted || !variants?.length) return undefined;
  if (wanted.sku) {
    const bySku = variants.find((variant) => variant.sku === wanted.sku);
    if (bySku) return bySku;
  }
  return variants.find(
    (variant) =>
      (!wanted.size || variant.size === wanted.size) &&
      (!wanted.color || variant.color === wanted.color) &&
      (!wanted.weight || variant.weight === wanted.weight) &&
      Boolean(wanted.size || wanted.color || wanted.weight),
  );
};

const unitMultiplier = (unit: "piece" | "set" | "dozen") =>
  unit === "dozen" ? 12 : unit === "set" ? 1 : 1;

export class QuotationService {
  async list(query: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = normalizeStatus(query.status) ?? query.status;
    if (query.search) {
      const rx = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { quotationNumber: rx },
        { "client.name": rx },
        { "client.email": rx },
        { "client.company": rx },
      ];
    }
    const [data, total] = await Promise.all([
      Quotation.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("items.product", "name itemCode sku images materials variants unitsPerBox containerCapacity")
        .lean(),
      Quotation.countDocuments(filter),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getById(id: string) {
    const doc = await Quotation.findById(id).populate(
      "items.product",
      "name itemCode sku slug images materials variants unitsPerBox containerCapacity basePrice cbmPerUnit unitType",
    );
    if (!doc) throw new ApiError(404, "Quotation not found");
    return doc;
  }

  async nextNumber() {
    const settings = await settingsService.get();
    const year = new Date().getUTCFullYear();
    const prefix = (settings.quotation.prefix || "QT").toUpperCase();
    const stem = `${prefix}-${year}-`;
    const latest = await Quotation.findOne({
      quotationNumber: new RegExp(`^${stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\d+$`),
    })
      .sort({ quotationNumber: -1 })
      .select("quotationNumber")
      .lean();
    const last = latest?.quotationNumber
      ? Number(String(latest.quotationNumber).split("-").pop())
      : 0;
    const seq = (Number.isFinite(last) ? last : 0) + 1;
    return formatQuotationNumber(prefix, year, seq);
  }

  async listMine(user: { id: string; email: string }, query: { page?: number; limit?: number }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const email = user.email.toLowerCase();
    const createdBy = mongoose.Types.ObjectId.isValid(user.id)
      ? new mongoose.Types.ObjectId(user.id)
      : user.id;
    const filter = {
      $or: [{ createdBy }, { buyerAccountId: createdBy }, { buyerAccountId: { $exists: false }, "client.email": email }],
    };
    const [data, total] = await Promise.all([
      Quotation.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Quotation.countDocuments(filter),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  private async buildItems(incoming: IncomingItem[], staffOverride: boolean): Promise<{
    items: IQuotationItem[];
    subtotal: number;
    totalCbm: number;
  }> {
    const items: IQuotationItem[] = [];
    const printOptions = incoming.some((row) => row.customSpec)
      ? (await settingsService.get()).printOptions ?? []
      : [];
    const lineIds = new Set<string>();
    for (const row of incoming) {
      const product = await Product.findById(row.product).lean();
      if (!product) throw new ApiError(400, `Product not found: ${row.product}`);
      const unitType = row.unitType ?? product.unitType ?? "piece";
      const qty = row.quantity * unitMultiplier(unitType);
      // Price from the database only: the chosen variant's own price when it has one.
      const variant = findVariant(product.variants, row.variant);
      const custom = normalizeCustomSpec(product, printOptions, row.customSpec);
      const legacyBranded = row.variant?.customization === "branded";
      const branded = Boolean(custom?.branded) || legacyBranded;
      const sides = custom?.spec.print ? custom.spec.print.sides : legacyBranded ? row.variant?.customizationSides ?? [] : [];
      const systemPrice = resolveUnitPrice({
        variantPrice: variant?.price && variant.price > 0 ? variant.price : product.basePrice,
        quantity: row.quantity, volumeTiers: product.volumeTiers, boxPricing: product.boxPricing,
        customized: Boolean(row.customDesign) || branded,
        selectedSides: branded ? sides : [],
        customization: product.customization,
      }).unitPrice;
      // A customized line has a price only where the admin set rules for every choice.
      const systemEstimate = custom?.customized
        ? custom.extraPerUnit == null ? null : roundMoney(systemPrice + custom.extraPerUnit)
        : undefined;
      let priceSource: IQuotationItem["priceSource"] = custom?.customized
        ? systemEstimate == null ? "on-request" : "estimate"
        : "system";
      let unitPrice = systemEstimate === undefined ? systemPrice : systemEstimate ?? 0;
      if (staffOverride && row.unitPrice != null) {
        unitPrice = row.unitPrice;
        priceSource = "staff";
      }
      let lineId = row.lineId || randomUUID();
      if (lineIds.has(lineId)) lineId = randomUUID();
      lineIds.add(lineId);
      // Cartons and CBM from the carton the buyer chose; products without cartons use CBM per unit.
      const cartonOptions = productCartonOptions(product);
      const carton = row.cartonKey ? cartonOptions.find((item) => item.key === row.cartonKey) : cartonOptions[0];
      if (row.cartonKey && !carton) {
        throw new ApiError(400, `Carton "${row.cartonKey}" is not offered for ${product.name}`, "CARTON_NOT_OFFERED");
      }
      const cartons = carton ? cartonsFor(qty, carton) : undefined;
      const cbmPerUnit = carton ? Number((cartonCbm(carton) / carton.pcsPerCarton).toFixed(6)) : product.cbmPerUnit ?? 0;
      const lineCbm = carton && cartons != null ? Number((cartons * cartonCbm(carton)).toFixed(6)) : totalCbm(qty, cbmPerUnit);
      const lineWeightKg = carton?.grossWeightKg != null && cartons != null ? Number((cartons * carton.grossWeightKg).toFixed(2)) : undefined;
      const lineTotal = Number((row.quantity * unitPrice).toFixed(2));
      const snap = productQuoteSnapshot(product);
      items.push({
        product: product._id,
        name: product.name,
        itemCode: (product.itemCode || product.sku || "").toString().trim().toUpperCase() || undefined,
        image: snap.image,
        materials: snap.materials,
        itemSize: snap.itemSize,
        unitsPerCtn: snap.unitsPerCtn,
        fortyHqCapacity: snap.fortyHqCapacity,
        quantity: row.quantity,
        unitType,
        unitPrice,
        lineTotal,
        cbmPerUnit,
        lineCbm,
        notes: row.notes,
        setSummary: product.unitType === "set" ? setContentsSummary(product.setContents) || undefined : undefined,
        variant: row.variant || custom?.branded
          ? {
              ...row.variant,
              sku: variant?.sku ?? row.variant?.sku,
              ...(custom?.branded ? { customization: "branded" as const, customizationSides: sides } : {}),
            }
          : undefined,
        customDesign: row.customDesign,
        lineId,
        carton: carton
          ? {
              key: carton.key,
              label: carton.label,
              lengthCm: carton.lengthCm,
              widthCm: carton.widthCm,
              heightCm: carton.heightCm,
              pcsPerCarton: carton.pcsPerCarton,
              grossWeightKg: carton.grossWeightKg ?? undefined,
            }
          : undefined,
        cartons,
        lineWeightKg,
        customSpec: custom?.spec,
        customizedModules: custom?.modules,
        systemEstimate: systemEstimate ?? undefined,
        priceSource,
      } as IQuotationItem);
    }
    const subtotal = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
    const cbm = Number(items.reduce((sum, item) => sum + item.lineCbm, 0).toFixed(6));
    return { items, subtotal, totalCbm: cbm };
  }

  private emptyLanded(subtotal: number) {
    return {
      subtotal,
      shippingCost: 0,
      insuranceCost: 0,
      customsDuty: 0,
      vatAmount: 0,
      handlingFees: 0,
      agentCommission: 0,
      totalLandedCost: subtotal,
    };
  }

  private async computeImportCost(args: {
    items: IQuotationItem[];
    subtotal: number;
    cbm: number;
    firstProductId?: string;
    shippingMethod?: "sea" | "air" | "rail";
    containerType?: "twentyFoot" | "fortyFoot";
    currency?: "USD" | "EUR";
    shipment?: ShipmentChoice;
  }) {
    const settings = await settingsService.get();
    const shippingMethod =
      args.shippingMethod ?? settings.importConfig?.defaultShippingMethod ?? "sea";
    const containerType =
      args.containerType ?? settings.importConfig?.defaultContainer ?? "twentyFoot";
    const currency = args.currency ?? settings.importConfig?.currency ?? "EUR";
    const qty = args.items.reduce((sum, item) => sum + item.quantity, 0) || 1;
    const boxesRequired = args.items.reduce((sum, item) => sum + (item.cartons ?? 0), 0);
    let landed = this.emptyLanded(args.subtotal);
    // Admin freight and import rates are added only when the admin chose them and reviewed them.
    const adminRates = await importCostService.adminRatesActive();
    if (adminRates) {
      const hsCode = args.firstProductId
        ? (await Product.findById(args.firstProductId).lean())?.hsCode
        : undefined;
      try {
        landed = await importCostService.calculate({
          fobPrice: args.subtotal / qty,
          quantity: qty,
          cbm: args.cbm,
          shippingMethod,
          containerType,
          hsCode,
          currency,
        });
      } catch {
        // Keep FOB totals if import rates are not ready.
      }
    }
    // Loading port charges, from the port's own list (kept as a copy on the quotation).
    const port = await portService.forQuotation(args.shipment?.portId ?? null);
    const plan = args.shipment?.containerPlan ?? null;
    // Charges are converted into the quotation currency at the admin's USD/EUR rate from settings.
    const usdPerEur = Number(settings.fxRates?.usdPerEur);
    const converts = Boolean(port && port.currency !== currency);
    if (converts && !(usdPerEur > 0)) {
      throw new ApiError(409, "Set the USD/EUR exchange rate in settings before using this port", "FX_RATE_MISSING");
    }
    const factor = !converts ? 1 : currency === "EUR" ? 1 / usdPerEur : usdPerEur;
    const charges = port
      ? portChargeLines(
          port.charges.map((charge) => ({ label: charge.label, basis: charge.basis, amount: Number((charge.amount * factor).toFixed(4)) })),
          { cbm: args.cbm, cartons: boxesRequired, plan },
        )
      : { lines: [], total: 0 };
    const loadingPort = port
      ? {
          portId: port._id, name: port.name, code: port.code, city: port.city, country: port.country, currency: port.currency,
          fxUsdPerEur: converts ? usdPerEur : undefined,
        }
      : undefined;
    // VAT is shown in the breakdown but kept out of the total (businesses reclaim it).
    const total = Number(((adminRates ? landed.totalLandedCost - landed.vatAmount : args.subtotal) + charges.total).toFixed(2));
    return {
      landed,
      shippingMethod,
      containerType,
      currency,
      boxesRequired,
      total,
      importCostMode: adminRates ? ("admin-rates" as const) : ("buyer" as const),
      loadingPort,
      containerPlan: plan ?? undefined,
      portCharges: charges.lines,
      portChargesTotal: charges.total,
    };
  }

  async create(body: {
    client: {
      name: string;
      email: string;
      phone?: string;
      company?: string;
      address?: string;
      taxId?: string;
    };
    items: IncomingItem[];
    notes?: string;
    designFiles?: Array<{ url: string; name?: string }>;
    status?: "draft" | "new" | "pending";
    shippingMethod?: "sea" | "air" | "rail";
    containerType?: "twentyFoot" | "fortyFoot";
    currency?: "USD" | "EUR";
    createdBy?: string;
    language?: "en" | "es" | "nl" | "de" | "ar";
    loadingPort?: string;
    containerPlan?: ContainerPlan;
  }, staffOverride = false) {
    const settings = await settingsService.get();
    const { items, subtotal, totalCbm: cbm } = await this.buildItems(body.items, staffOverride);
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + (settings.quotation.validDays || 30));
    const quotationNumber = await this.nextNumber();
    const buyerAccountId = staffOverride
      ? (await User.findOne({ email: body.client.email.toLowerCase(), isActive: true }).select("_id").lean())?._id ?? null
      : body.createdBy;
    const buyer = buyerAccountId
      ? await User.findById(buyerAccountId).select("preferredLanguage").lean<{ preferredLanguage?: "en" | "es" | "nl" | "de" | "ar" }>()
      : null;
    const costs = await this.computeImportCost({
      items,
      subtotal,
      cbm,
      firstProductId: body.items[0]?.product,
      shippingMethod: body.shippingMethod,
      containerType: body.containerType,
      currency: body.currency,
      shipment: { portId: body.loadingPort, containerPlan: body.containerPlan },
    });
    const { landed, shippingMethod, containerType, currency, boxesRequired } = costs;
    const created = await Quotation.create({
      quotationNumber,
      client: body.client,
      items,
      subtotal,
      totalCbm: cbm,
      total: costs.total,
      importCostMode: costs.importCostMode,
      loadingPort: costs.loadingPort,
      containerPlan: costs.containerPlan,
      portCharges: costs.portCharges,
      portChargesTotal: costs.portChargesTotal,
      currency,
      costBreakdown: {
        subtotal: landed.subtotal,
        shippingCost: landed.shippingCost,
        insuranceCost: landed.insuranceCost,
        customsDuty: landed.customsDuty,
        vatAmount: landed.vatAmount,
        handlingFees: landed.handlingFees,
        agentCommission: landed.agentCommission,
        totalCost: landed.totalLandedCost,
      },
      shippingDetails: {
        method: shippingMethod,
        containerType,
        totalCBM: cbm,
        boxesRequired,
      },
      notes: body.notes,
      designFiles: body.designFiles ?? [],
      status: body.status === "draft" ? "draft" : "new",
      validUntil,
      createdBy: body.createdBy,
      buyerAccountId,
      language: body.language ?? buyer?.preferredLanguage ?? "en",
      activity: [
        {
          at: new Date(),
          by: staffOverride ? "staff" : "buyer",
          type: body.status === "draft" ? "created" : "submitted",
          userId: body.createdBy,
        },
      ],
    });
    created.pdfUrl = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/api/v1/quotations/${created._id}/pdf`;
    await created.save();

    if (created.status === "new") {
      await emailService.sendQuotationRequestToAdmin({
        quotationNumber: created.quotationNumber,
        client: created.client,
        total: created.total,
        totalCbm: created.totalCbm,
        itemCount: created.items.length,
        items: created.items,
      });
    }

    return created;
  }

  async update(
    id: string,
    body: {
      client?: Partial<{ name: string; email: string; phone?: string; company?: string }>;
      items?: IncomingItem[];
      notes?: string;
      validUntil?: Date | null;
      loadingPort?: string | null;
      containerPlan?: ContainerPlan | null;
    },
    staffOverride = false,
  ) {
    const doc = await this.getById(id);
    if ((body.items || body.loadingPort !== undefined || body.containerPlan !== undefined) && LOCKED_STATUSES.has(doc.status)) {
      throw new ApiError(409, "This quotation was accepted. Reopen the negotiation to change it.", "QUOTE_LOCKED");
    }
    const shipmentChanged = body.loadingPort !== undefined || body.containerPlan !== undefined;
    if (body.containerPlan !== undefined) doc.containerPlan = body.containerPlan ?? undefined;
    if (body.client) Object.assign(doc.client, body.client);
    if (staffOverride && body.client?.email) {
      doc.buyerAccountId = (await User.findOne({ email: body.client.email.toLowerCase(), isActive: true }).select("_id"))?._id as mongoose.Types.ObjectId ?? null;
    }
    if (body.notes !== undefined) doc.notes = body.notes;
    if (body.validUntil !== undefined) doc.validUntil = body.validUntil ?? undefined;
    if (body.items) {
      await this.refreshDraft(doc, body.items, staffOverride, body.loadingPort);
    } else if (shipmentChanged) {
      const first = doc.items[0]?.product as unknown as { _id?: unknown } | undefined;
      await this.applyTotals(doc, { items: doc.items, subtotal: doc.subtotal, totalCbm: doc.totalCbm }, String(first?._id ?? first ?? ""), body.loadingPort);
    }
    await doc.save();
    return doc;
  }

  private async refreshDraft(doc: IQuotation, lines: IncomingItem[], staffOverride: boolean, requestedPort?: string | null) {
    const built = await this.buildItems(lines, staffOverride);
    await this.applyTotals(doc, built, lines[0]?.product, requestedPort);
  }

  /** Puts lines on the quotation and works out subtotal, CBM and the landed cost again. */
  private async applyTotals(
    doc: IQuotation,
    built: { items: IQuotationItem[]; subtotal: number; totalCbm: number },
    firstProductId?: string,
    /** A port the request asks for; undefined keeps the quotation's own port. */
    requested?: string | null,
  ) {
    const portId = requested !== undefined ? requested : doc.loadingPort?.portId ? String(doc.loadingPort.portId) : null;
    const costs = await this.computeImportCost({
      items: built.items, subtotal: built.subtotal, cbm: built.totalCbm, firstProductId,
      currency: doc.currency, shippingMethod: doc.shippingDetails?.method, containerType: doc.shippingDetails?.containerType,
      shipment: { portId, containerPlan: doc.containerPlan ?? null },
    }).catch(async (error: unknown) => {
      // A port switched off since the quote was made: keep the stored copy rather than fail.
      if ((error as { code?: string })?.code !== "PORT_NOT_AVAILABLE" || requested !== undefined) throw error;
      return this.computeImportCost({
        items: built.items, subtotal: built.subtotal, cbm: built.totalCbm, firstProductId,
        currency: doc.currency, shippingMethod: doc.shippingDetails?.method, containerType: doc.shippingDetails?.containerType,
        shipment: { portId: null, containerPlan: doc.containerPlan ?? null },
      });
    });
    const { landed, shippingMethod, containerType, boxesRequired } = costs;
    doc.items = built.items;
    doc.subtotal = built.subtotal;
    doc.totalCbm = built.totalCbm;
    doc.total = costs.total;
    doc.importCostMode = costs.importCostMode;
    doc.loadingPort = costs.loadingPort;
    doc.portCharges = costs.portCharges;
    doc.portChargesTotal = costs.portChargesTotal;
    doc.costBreakdown = { subtotal: landed.subtotal, shippingCost: landed.shippingCost, insuranceCost: landed.insuranceCost,
      customsDuty: landed.customsDuty, vatAmount: landed.vatAmount, handlingFees: landed.handlingFees,
      agentCommission: landed.agentCommission, totalCost: landed.totalLandedCost };
    doc.shippingDetails = { ...doc.shippingDetails, method: shippingMethod, containerType, totalCBM: built.totalCbm, boxesRequired };
  }

  /** Staff set their own unit price on one line (for example a customized line on request). */
  async setLinePrice(id: string, index: number, unitPrice: number, lineId?: string) {
    const doc = await this.getById(id);
    if (LOCKED_STATUSES.has(doc.status)) {
      throw new ApiError(409, "This quotation was accepted. Reopen the negotiation to change prices.", "QUOTE_LOCKED");
    }
    const line = doc.items[index];
    if (!line) throw new ApiError(404, "Quotation line not found", "LINE_NOT_FOUND");
    if (lineId && line.lineId && line.lineId !== lineId) {
      throw new ApiError(409, "The lines of this quotation changed. Reload it and try again.", "LINE_CHANGED");
    }
    line.unitPrice = roundMoney(unitPrice);
    line.lineTotal = Number((line.quantity * line.unitPrice).toFixed(2));
    line.priceSource = "staff";
    const items = doc.items;
    const subtotal = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
    // getById fills in the product, so take its id.
    const first = items[0]?.product as unknown as { _id?: unknown } | undefined;
    await this.applyTotals(doc, { items, subtotal, totalCbm: doc.totalCbm }, String(first?._id ?? first ?? ""));
    doc.markModified("items");
    await doc.save();
    return doc;
  }

  /**
   * Prices the lines again with staff overrides (unit price and/or quantity per line id).
   * Lines without an override keep a staff price, otherwise they are priced from the product.
   */
  async repriceLines(doc: IQuotation, overrides: Map<string, { unitPrice?: number; quantity?: number }>) {
    await this.refreshDraft(
      doc,
      doc.items.map((line) => {
        const override = line.lineId ? overrides.get(line.lineId) : undefined;
        const kept = line.priceSource === "staff" || !line.priceSource ? line.unitPrice : undefined;
        return {
          variant: line.variant,
          product: productIdOf(line.product),
          quantity: override?.quantity ?? line.quantity,
          unitType: line.unitType,
          notes: line.notes,
          customDesign: line.customDesign,
          unitPrice: override?.unitPrice ?? kept,
          lineId: line.lineId,
          customSpec: line.customSpec as CustomSpecInput | undefined,
          cartonKey: line.carton?.key,
        };
      }),
      true,
    );
  }

  /** Legacy status names (before Phase 6) are renamed once, at start-up. */
  async migrateLegacyStatuses() {
    let changed = 0;
    for (const [legacy, status] of Object.entries(LEGACY_STATUS)) {
      const result = await Quotation.collection.updateMany({ status: legacy }, { $set: { status } });
      changed += result.modifiedCount;
    }
    return changed;
  }

  async submit(id: string, user: Parameters<QuotationService["assertAccess"]>[1]) {
    const doc = await this.getById(id);
    this.assertAccess(doc, user);
    if (doc.status !== "draft") {
      throw new ApiError(400, "Only draft quotations can be submitted");
    }
    await this.refreshDraft(doc, doc.items.map(line => ({
      variant: line.variant,
      product: productIdOf(line.product), quantity: line.quantity, unitType: line.unitType,
      notes: line.notes, customDesign: line.customDesign,
      // Staff keep the prices they set; everyone else is priced again from the database.
      unitPrice: line.priceSource === "staff" || !line.priceSource ? line.unitPrice : undefined,
      lineId: line.lineId, customSpec: line.customSpec as CustomSpecInput | undefined,
      cartonKey: line.carton?.key,
    })), Boolean(user?.canEdit));
    doc.status = "new";
    doc.activity.push({ at: new Date(), by: "buyer", type: "submitted", userId: user?.id as unknown as mongoose.Types.ObjectId });
    await doc.save();
    await emailService.sendQuotationRequestToAdmin({
      quotationNumber: doc.quotationNumber,
      client: doc.client,
      total: doc.total,
      totalCbm: doc.totalCbm,
      itemCount: doc.items.length,
      items: doc.items,
    });
    return doc;
  }

  async remove(id: string) {
    const doc = await Quotation.findByIdAndDelete(id);
    if (!doc) throw new ApiError(404, "Quotation not found");
    return { deleted: true };
  }

  assertAccess(
    doc: { client: { email: string }; createdBy?: unknown; buyerAccountId?: unknown },
    user?: { id?: string; role?: string; email?: string; canViewAll?: boolean; canEdit?: boolean },
  ) {
    // Staff whose role includes quotations (see utils/permissions.ts) see every quotation.
    if (user?.canViewAll) return;
    if (user?.id && doc.createdBy && String(doc.createdBy) === String(user.id)) return;
    if (user?.id && doc.buyerAccountId && String(doc.buyerAccountId) === user.id) return;
    if (doc.buyerAccountId === undefined && user?.email && user.email.toLowerCase() === doc.client.email.toLowerCase()) return;
    throw new ApiError(403, "Forbidden");
  }

  /** Emails the quotation PDF to the buyer. Status and versions are handled by the workflow service. */
  async emailQuote(doc: IQuotation, message?: string) {
    const settings = await settingsService.get();
    const template = settings.quotationPdfTemplate ?? defaultQuotationPdfTemplate();
    const pdf = await buildQuotationPdf(doc, template);
    doc.pdfUrl = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/api/v1/quotations/${doc._id}/pdf`;
    return emailService.sendQuotationToClient({
      to: doc.client.email,
      quotationNumber: doc.quotationNumber,
      clientName: doc.client.name,
      company: (doc.client as { company?: string }).company,
      validUntil: doc.validUntil,
      message,
      pdf,
    });
  }

  async pdfBuffer(id: string, user: Parameters<QuotationService["assertAccess"]>[1]) {
    const doc = await this.getById(id);
    this.assertAccess(doc, user);
    const settings = await settingsService.get();
    const template = settings.quotationPdfTemplate ?? defaultQuotationPdfTemplate();
    return { buffer: await buildQuotationPdf(doc, template), quotation: doc };
  }

  async previewPdf(body: {
    client: {
      name: string;
      email: string;
      phone?: string;
      company?: string;
      address?: string;
      taxId?: string;
    };
    items: IncomingItem[];
    notes?: string;
    designFiles?: Array<{ url: string; name?: string }>;
    currency?: "USD" | "EUR";
    loadingPort?: string;
    containerPlan?: ContainerPlan;
  }, staffOverride = false) {
    const { items, subtotal, totalCbm: cbm } = await this.buildItems(body.items, staffOverride);
    const settings = await settingsService.get();
    const template = settings.quotationPdfTemplate ?? defaultQuotationPdfTemplate();
    const costs = await this.computeImportCost({
      items,
      subtotal,
      cbm,
      firstProductId: body.items[0]?.product,
      currency: body.currency,
      shipment: { portId: body.loadingPort, containerPlan: body.containerPlan },
    });
    const { landed, shippingMethod, containerType, currency, boxesRequired } = costs;
    return buildQuotationPdf({
      quotationNumber: "PREVIEW",
      client: body.client,
      items,
      subtotal,
      totalCbm: cbm,
      total: costs.total,
      importCostMode: costs.importCostMode,
      loadingPort: costs.loadingPort,
      containerPlan: costs.containerPlan,
      portCharges: costs.portCharges,
      portChargesTotal: costs.portChargesTotal,
      currency,
      costBreakdown: {
        subtotal: landed.subtotal,
        shippingCost: landed.shippingCost,
        insuranceCost: landed.insuranceCost,
        customsDuty: landed.customsDuty,
        vatAmount: landed.vatAmount,
        handlingFees: landed.handlingFees,
        agentCommission: landed.agentCommission,
        totalCost: landed.totalLandedCost,
      },
      shippingDetails: {
        method: shippingMethod,
        containerType,
        totalCBM: cbm,
        boxesRequired,
      },
      notes: body.notes,
      designFiles: body.designFiles ?? [],
      createdAt: new Date(),
    } as IQuotation, template);
  }

  async previewTemplatePdf() {
    const settings = await settingsService.get();
    const template = settings.quotationPdfTemplate ?? defaultQuotationPdfTemplate();
    const products = await Product.find({ isActive: true }).limit(3).lean();
    const sampleItems =
      products.length > 0
        ? products.map((product, index) => {
            const snap = productQuoteSnapshot(product);
            const unitPrice = product.basePrice ?? 0;
            const quantity = (index + 1) * 500;
            const cbmPerUnit = product.cbmPerUnit ?? 0;
            return {
              product: product._id,
              name: product.name,
              itemCode: product.itemCode || product.sku,
              image: snap.image,
              materials: snap.materials,
              itemSize: snap.itemSize,
              unitsPerCtn: snap.unitsPerCtn,
              fortyHqCapacity: snap.fortyHqCapacity,
              quantity,
              unitType: product.unitType ?? "piece",
              unitPrice,
              lineTotal: unitPrice * quantity,
              cbmPerUnit,
              lineCbm: cbmPerUnit * quantity,
              notes: "",
            };
          })
        : [
            {
              product: "000000000000000000000000",
              name: "Sample jute tote",
              itemCode: "PRD-TOTE-2026-001",
              materials: "Jute, cotton lining",
              itemSize: "40×35×15 cm",
              unitsPerCtn: 50,
              fortyHqCapacity: 12000,
              quantity: 1000,
              unitType: "piece" as const,
              unitPrice: 1.85,
              lineTotal: 1850,
              cbmPerUnit: 0.021,
              lineCbm: 21,
              notes: "Natural color",
            },
          ];
    const subtotal = sampleItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const cbm = sampleItems.reduce((sum, item) => sum + item.lineCbm, 0);
    return buildQuotationPdf(
      {
        quotationNumber: "SAMPLE",
        client: {
          name: "Preview buyer",
          email: "buyer@example.com",
          company: "Example Import Co.",
          address: "Madrid, Spain",
        },
        items: sampleItems,
        subtotal,
        totalCbm: cbm,
        total: subtotal,
        currency: "EUR",
        notes: "Sample layout — not a real quotation.",
        designFiles: [],
        createdAt: new Date(),
        validUntil: new Date(Date.now() + 30 * 86400000),
      } as unknown as IQuotation,
      template,
    );
  }
}

export const quotationService = new QuotationService();
