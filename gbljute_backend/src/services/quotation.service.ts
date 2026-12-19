import mongoose from "mongoose";
import { Quotation, type IQuotation, type IQuotationItem, type QuotationStatus } from "../models/quotation.model.js";
import { User } from "../models/user.model.js";
import { Product } from "../models/product.model.js";
import { ApiError } from "../utils/api-error.js";
import { boxesNeeded, totalCbm } from "../utils/cbm.js";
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
};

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
    if (query.status) filter.status = query.status;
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
      const cbmPerUnit = product.cbmPerUnit ?? 0;
      const lineCbm = totalCbm(qty, cbmPerUnit);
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
  }) {
    const settings = await settingsService.get();
    const shippingMethod =
      args.shippingMethod ?? settings.importConfig?.defaultShippingMethod ?? "sea";
    const containerType =
      args.containerType ?? settings.importConfig?.defaultContainer ?? "twentyFoot";
    const currency = args.currency ?? settings.importConfig?.currency ?? "EUR";
    const qty = args.items.reduce((sum, item) => sum + item.quantity, 0) || 1;
    const hsCode = args.firstProductId
      ? (await Product.findById(args.firstProductId).lean())?.hsCode
      : undefined;
    let landed = this.emptyLanded(args.subtotal);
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
    const boxesRequired = args.items.reduce(
      (sum, item) => sum + boxesNeeded(item.quantity, 1),
      0,
    );
    return { landed, shippingMethod, containerType, currency, boxesRequired };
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
    status?: "draft" | "pending";
    shippingMethod?: "sea" | "air" | "rail";
    containerType?: "twentyFoot" | "fortyFoot";
    currency?: "USD" | "EUR";
    createdBy?: string;
  }, staffOverride = false) {
    const settings = await settingsService.get();
    const { items, subtotal, totalCbm: cbm } = await this.buildItems(body.items, staffOverride);
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + (settings.quotation.validDays || 30));
    const quotationNumber = await this.nextNumber();
    const { landed, shippingMethod, containerType, currency, boxesRequired } =
      await this.computeImportCost({
        items,
        subtotal,
        cbm,
        firstProductId: body.items[0]?.product,
        shippingMethod: body.shippingMethod,
        containerType: body.containerType,
        currency: body.currency,
      });
    const created = await Quotation.create({
      quotationNumber,
      client: body.client,
      items,
      subtotal,
      totalCbm: cbm,
      total: landed.totalLandedCost || subtotal,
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
      status: body.status ?? "pending",
      validUntil,
      createdBy: body.createdBy,
      buyerAccountId: staffOverride
        ? (await User.findOne({ email: body.client.email.toLowerCase(), isActive: true }).select("_id").lean())?._id ?? null
        : body.createdBy,
    });
    created.pdfUrl = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/api/v1/quotations/${created._id}/pdf`;
    await created.save();

    if (created.status === "pending") {
      await emailService.sendQuotationRequestToAdmin({
        quotationNumber: created.quotationNumber,
        client: created.client,
        total: created.total,
        totalCbm: created.totalCbm,
        itemCount: created.items.length,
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
    },
    staffOverride = false,
  ) {
    const doc = await this.getById(id);
    if (body.client) Object.assign(doc.client, body.client);
    if (staffOverride && body.client?.email) {
      doc.buyerAccountId = (await User.findOne({ email: body.client.email.toLowerCase(), isActive: true }).select("_id"))?._id as mongoose.Types.ObjectId ?? null;
    }
    if (body.notes !== undefined) doc.notes = body.notes;
    if (body.validUntil !== undefined) doc.validUntil = body.validUntil ?? undefined;
    if (body.items) {
      await this.refreshDraft(doc, body.items, staffOverride);
    }
    await doc.save();
    return doc;
  }

  private async refreshDraft(doc: IQuotation, lines: IncomingItem[], staffOverride: boolean) {
    const built = await this.buildItems(lines, staffOverride);
    await this.applyTotals(doc, built, lines[0]?.product);
  }

  /** Puts lines on the quotation and works out subtotal, CBM and the landed cost again. */
  private async applyTotals(
    doc: IQuotation,
    built: { items: IQuotationItem[]; subtotal: number; totalCbm: number },
    firstProductId?: string,
  ) {
    const { landed, shippingMethod, containerType, boxesRequired } = await this.computeImportCost({
      items: built.items, subtotal: built.subtotal, cbm: built.totalCbm, firstProductId,
      currency: doc.currency, shippingMethod: doc.shippingDetails?.method, containerType: doc.shippingDetails?.containerType,
    });
    doc.items = built.items;
    doc.subtotal = built.subtotal;
    doc.totalCbm = built.totalCbm;
    doc.total = landed.totalLandedCost;
    doc.costBreakdown = { subtotal: landed.subtotal, shippingCost: landed.shippingCost, insuranceCost: landed.insuranceCost,
      customsDuty: landed.customsDuty, vatAmount: landed.vatAmount, handlingFees: landed.handlingFees,
      agentCommission: landed.agentCommission, totalCost: landed.totalLandedCost };
    doc.shippingDetails = { ...doc.shippingDetails, method: shippingMethod, containerType, totalCBM: built.totalCbm, boxesRequired };
  }

  /** Staff set their own unit price on one line (for example a customized line on request). */
  async setLinePrice(id: string, index: number, unitPrice: number, lineId?: string) {
    const doc = await this.getById(id);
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

  async updateStatus(
    id: string,
    status: QuotationStatus,
    reviewedBy?: string,
  ) {
    const doc = await this.getById(id);
    const previous = doc.status;
    doc.status = status;
    if (reviewedBy && (status === "reviewed" || status === "sent" || status === "approved" || status === "rejected")) {
      doc.reviewedBy = reviewedBy as unknown as typeof doc.reviewedBy;
    }
    await doc.save();
    if (previous !== status) {
      await emailService.sendQuotationStatusUpdate({
        to: doc.client.email,
        quotationNumber: doc.quotationNumber,
        clientName: doc.client.name,
        status,
      });
    }
    return doc;
  }

  async submit(id: string, user: Parameters<QuotationService["assertAccess"]>[1]) {
    const doc = await this.getById(id);
    this.assertAccess(doc, user);
    if (doc.status !== "draft") {
      throw new ApiError(400, "Only draft quotations can be submitted");
    }
    await this.refreshDraft(doc, doc.items.map(line => ({
      variant: line.variant,
      product: String(line.product), quantity: line.quantity, unitType: line.unitType,
      notes: line.notes, customDesign: line.customDesign,
      // Staff keep the prices they set; everyone else is priced again from the database.
      unitPrice: line.priceSource === "staff" || !line.priceSource ? line.unitPrice : undefined,
      lineId: line.lineId, customSpec: line.customSpec as CustomSpecInput | undefined,
    })), Boolean(user?.canEdit));
    doc.status = "pending";
    await doc.save();
    await emailService.sendQuotationRequestToAdmin({
      quotationNumber: doc.quotationNumber,
      client: doc.client,
      total: doc.total,
      totalCbm: doc.totalCbm,
      itemCount: doc.items.length,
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

  async send(id: string, message?: string) {
    const doc = await this.getById(id);
    const settings = await settingsService.get();
    const template = settings.quotationPdfTemplate ?? defaultQuotationPdfTemplate();
    const pdf = await buildQuotationPdf(doc, template);
    const sent = await emailService.sendQuotationToClient({
      to: doc.client.email,
      quotationNumber: doc.quotationNumber,
      clientName: doc.client.name,
      company: (doc.client as { company?: string }).company,
      validUntil: doc.validUntil,
      message,
      pdf,
    });
    if (!sent) {
      throw new ApiError(502, "Could not send quotation email");
    }
    doc.status = "sent";
    doc.pdfUrl = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/api/v1/quotations/${doc._id}/pdf`;
    await doc.save();
    return doc;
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
  }, staffOverride = false) {
    const { items, subtotal, totalCbm: cbm } = await this.buildItems(body.items, staffOverride);
    const settings = await settingsService.get();
    const template = settings.quotationPdfTemplate ?? defaultQuotationPdfTemplate();
    const { landed, shippingMethod, containerType, currency, boxesRequired } =
      await this.computeImportCost({
        items,
        subtotal,
        cbm,
        firstProductId: body.items[0]?.product,
        currency: body.currency,
      });
    return buildQuotationPdf({
      quotationNumber: "PREVIEW",
      client: body.client,
      items,
      subtotal,
      totalCbm: cbm,
      total: landed.totalLandedCost || subtotal,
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
