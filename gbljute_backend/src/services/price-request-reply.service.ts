import mongoose from "mongoose";
import { PriceRequest, type IPriceRequest } from "../models/price-request.model.js";
import { PriceRequestReply, type IPriceRequestReply, type IReplyLine } from "../models/price-request-reply.model.js";
import { PurchaseCost } from "../models/purchase-cost.model.js";
import { Product, type ICartonOption } from "../models/product.model.js";
import { ApiError } from "../utils/api-error.js";
import {
  ReplyFileError,
  checkReply,
  parseReplyWorkbook,
  type ParsedRow,
  type ReplyLineValues,
} from "../utils/price-request-reply.js";

export type ManualLineInput = Omit<ReplyLineValues, "validUntil"> & { lineId: string; validUntil?: string | null };

export interface ChoiceInput {
  lineId: string;
  supplierId: string;
  useCarton?: boolean;
}

const MAX_CARTONS = 10;
const PCS: Record<string, string> = { en: "pcs", es: "uds.", nl: "st.", de: "Stk.", ar: "قطعة" };

const replyFields = (line: IReplyLine) => {
  const { line: _line, ...values } = line;
  return values;
};

export class PriceRequestReplyService {
  private async request(id: string) {
    const request = await PriceRequest.findById(id).lean<IPriceRequest>();
    if (!request) throw new ApiError(404, "Price request not found", "PRICE_REQUEST_NOT_FOUND");
    return request;
  }

  private supplierOn(request: IPriceRequest, supplierId: string) {
    const entry = request.suppliers.find((s) => String(s.supplier) === supplierId);
    if (!entry) throw new ApiError(400, "This factory is not on the request", "SUPPLIER_NOT_ON_REQUEST");
    return entry;
  }

  private checkLines(request: IPriceRequest) {
    return request.lines.map((line) => ({ id: String(line._id), refCode: line.refCode, name: line.name }));
  }

  /** Reads a filled file and reports what would be saved. Saves nothing. */
  async preview(id: string, supplierId: string, buffer: Buffer) {
    const request = await this.request(id);
    const entry = this.supplierOn(request, supplierId);
    let parsed;
    try {
      parsed = await parseReplyWorkbook(buffer);
    } catch (error) {
      if (error instanceof ReplyFileError) throw new ApiError(400, error.message, "REPLY_FILE_UNREADABLE");
      throw error;
    }
    if (parsed.meta) {
      if (parsed.meta.requestId && parsed.meta.requestId !== String(request._id)) {
        throw new ApiError(400, `This file belongs to another request (${parsed.meta.number || "unknown"}), not ${request.number}.`, "REPLY_WRONG_REQUEST");
      }
      if (parsed.meta.supplierId && parsed.meta.supplierId !== supplierId) {
        const other = request.suppliers.find((s) => String(s.supplier) === parsed.meta!.supplierId);
        throw new ApiError(400, `This file was made for ${other?.name ?? "another factory"}, not ${entry.name}. Upload it under that factory.`, "REPLY_WRONG_SUPPLIER");
      }
    }
    const checked = checkReply(this.checkLines(request), request.tiers, parsed.rows);
    const warnings = [...checked.warnings];
    if (!parsed.meta) warnings.unshift("This file has no hidden request details (maybe copied into a new file); lines were matched by ref code.");
    const extraTiers = parsed.tiers.filter((qty) => !request.tiers.includes(qty));
    if (extraTiers.length) warnings.push(`The file has prices for other quantities too (${extraTiers.join(", ")} pcs); they are kept.`);
    if (!checked.lines.length) throw new ApiError(400, "No line of this request was found in the file.", "REPLY_EMPTY");
    return { ...checked, warnings, total: request.lines.length };
  }

  private async nextRound(requestId: mongoose.Types.ObjectId, supplierId: string) {
    const last = await PriceRequestReply.findOne({ request: requestId, supplier: supplierId }).sort({ round: -1 }).select("round").lean();
    return (last?.round ?? 0) + 1;
  }

  private async create(request: IPriceRequest, supplierId: string, data: {
    source: "excel" | "manual"; lines: Array<ReplyLineValues & { lineId: string }>; warnings: string[];
    file?: Buffer; fileName?: string; userId?: string;
  }) {
    const entry = this.supplierOn(request, supplierId);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const reply = await PriceRequestReply.create({
          request: request._id,
          supplier: entry.supplier,
          supplierName: entry.name,
          round: await this.nextRound(request._id as mongoose.Types.ObjectId, supplierId),
          source: data.source,
          fileName: data.fileName,
          file: data.file,
          warnings: data.warnings,
          lines: data.lines.map(({ lineId, ...values }) => ({ line: lineId, ...values })),
          createdBy: data.userId,
        });
        const { file: _file, ...rest } = reply.toObject();
        return rest;
      } catch (error) {
        if ((error as { code?: number }).code !== 11000 || attempt === 2) throw error;
      }
    }
    throw new ApiError(500, "Could not save the reply");
  }

  async saveExcel(id: string, supplierId: string, buffer: Buffer, fileName: string, userId?: string) {
    const checked = await this.preview(id, supplierId, buffer);
    const request = await this.request(id);
    return this.create(request, supplierId, {
      source: "excel", lines: checked.lines, warnings: checked.warnings, file: buffer, fileName: fileName.slice(0, 200), userId,
    });
  }

  async saveManual(id: string, supplierId: string, input: ManualLineInput[], userId?: string) {
    const request = await this.request(id);
    this.supplierOn(request, supplierId);
    const rows: ParsedRow[] = input.map(({ lineId, validUntil, ...values }, index) => ({
      ...values,
      row: index + 1,
      lineId,
      validUntil: validUntil ? new Date(validUntil) : undefined,
      unreadable: [],
    }));
    const checked = checkReply(this.checkLines(request), request.tiers, rows);
    if (!checked.lines.length) throw new ApiError(400, "Enter at least one price or detail.", "REPLY_EMPTY");
    return this.create(request, supplierId, { source: "manual", lines: checked.lines, warnings: checked.warnings, userId });
  }

  async list(id: string) {
    await this.request(id);
    return PriceRequestReply.find({ request: id }).sort({ supplierName: 1, round: 1 }).lean();
  }

  async file(id: string, replyId: string) {
    const reply = await PriceRequestReply.findOne({ _id: replyId, request: id }).select("+file fileName").lean();
    if (!reply?.file) throw new ApiError(404, "No file for this reply", "REPLY_FILE_NOT_FOUND");
    return { buffer: Buffer.from(reply.file as unknown as Uint8Array), fileName: reply.fileName || "reply.xlsx" };
  }

  /** Removes one round (for an upload made by mistake). Saved purchase costs stay. */
  async remove(id: string, replyId: string) {
    const reply = await PriceRequestReply.findOneAndDelete({ _id: replyId, request: id });
    if (!reply) throw new ApiError(404, "Reply not found", "REPLY_NOT_FOUND");
    return { deleted: true };
  }

  /**
   * Saves the chosen factory's latest prices as purchase costs, marks the choice on the
   * request line and, when asked, adds the factory's carton to the product's carton options.
   */
  async saveChoices(id: string, choices: ChoiceInput[], userId?: string) {
    const request = await this.request(id);
    type ReplyDoc = mongoose.HydratedDocument<IPriceRequestReply>;
    const latest = new Map<string, ReplyDoc | null>();
    const result = { saved: 0, cartonsAdded: 0, notes: [] as string[] };
    const cartonsByProduct = new Map<string, Array<{ line: IPriceRequest["lines"][number]; values: ReturnType<typeof replyFields> }>>();

    // Check every choice first, so a bad one saves nothing.
    const planned: Array<{ line: IPriceRequest["lines"][number]; entry: IPriceRequest["suppliers"][number]; reply: ReplyDoc; values: ReturnType<typeof replyFields>; useCarton: boolean }> = [];
    const seen = new Set<string>();
    for (const choice of choices) {
      if (seen.has(choice.lineId)) throw new ApiError(400, "Choose one factory per line", "DUPLICATE_CHOICE");
      seen.add(choice.lineId);
      const line = request.lines.find((l) => String(l._id) === choice.lineId);
      if (!line) throw new ApiError(400, "A chosen line is no longer on the request", "LINE_NOT_FOUND");
      const entry = this.supplierOn(request, choice.supplierId);
      if (!latest.has(choice.supplierId)) {
        latest.set(choice.supplierId, await PriceRequestReply.findOne({ request: request._id, supplier: choice.supplierId }).sort({ round: -1 }));
      }
      const reply = latest.get(choice.supplierId);
      const replyLine = reply?.lines.find((l) => String(l.line) === choice.lineId);
      if (!reply || !replyLine || !replyLine.prices.length) {
        throw new ApiError(400, `${entry.name} has no price for ${line.refCode} in the latest reply`, "NO_PRICE");
      }
      const values = replyFields((replyLine as unknown as { toObject?: () => IReplyLine }).toObject?.() ?? replyLine);
      planned.push({ line, entry, reply, values, useCarton: Boolean(choice.useCarton) });
    }

    for (const { line, entry, reply, values, useCarton } of planned) {
      // Asking only for the carton of a line already saved from this round: keep the one cost record.
      const already = await PurchaseCost.exists({ reply: reply._id, request: request._id, refCode: line.refCode, product: line.product });
      if (already) {
        result.notes.push(`${line.refCode}: cost from ${entry.name} round ${reply.round} was already saved.`);
      } else {
      await PurchaseCost.create({
        product: line.product,
        sku: line.sku,
        refCode: line.refCode,
        name: line.name,
        supplier: entry.supplier,
        supplierName: entry.name,
        request: request._id,
        requestNumber: request.number,
        reply: reply._id,
        round: reply.round,
        portName: request.portName,
        ...values,
        createdBy: userId,
      });
      result.saved += 1;
      }
      await PriceRequest.updateOne(
        { _id: request._id, "lines._id": line._id },
        { $set: { "lines.$.chosenSupplier": entry.supplier, "lines.$.chosenSupplierName": entry.name, "lines.$.chosenAt": new Date() } },
      );
      if (useCarton) {
        const list = cartonsByProduct.get(String(line.product)) ?? [];
        list.push({ line, values });
        cartonsByProduct.set(String(line.product), list);
      }
    }

    for (const [productId, items] of cartonsByProduct) {
      const product = await Product.findById(productId).select("cartonOptions").lean();
      if (!product) continue;
      const options: ICartonOption[] = [...(product.cartonOptions ?? [])];
      let changed = false;
      for (const { line, values } of items) {
        const { cartonLengthCm: l, cartonWidthCm: w, cartonHeightCm: h, pcsPerCarton: pcs, cartonGrossKg: kg } = values;
        if (!l || !w || !h || !pcs) { result.notes.push(`${line.refCode}: carton not added, the factory's carton details are incomplete.`); continue; }
        if (l > 500 || w > 500 || h > 500 || !Number.isInteger(pcs)) { result.notes.push(`${line.refCode}: carton not added, the size or pcs per carton look wrong.`); continue; }
        if (options.some((o) => o.lengthCm === l && o.widthCm === w && o.heightCm === h && o.pcsPerCarton === pcs)) {
          result.notes.push(`${line.refCode}: this carton is already on the product.`);
          continue;
        }
        if (options.length >= MAX_CARTONS) { result.notes.push(`${line.refCode}: carton not added, the product already has ${MAX_CARTONS} cartons.`); continue; }
        const base = `f-${request.number.toLowerCase()}`.replace(/[^a-z0-9-]/g, "").slice(0, 34);
        let n = 1;
        while (options.some((o) => o.key === `${base}-${n}`)) n += 1;
        const size = `${l} × ${w} × ${h} cm`;
        options.push({
          key: `${base}-${n}`,
          // Buyers see this label: sizes only, never the factory.
          label: Object.fromEntries(Object.entries(PCS).map(([lang, word]) => [lang, `${pcs} ${word} · ${size}`])) as ICartonOption["label"],
          lengthCm: l, widthCm: w, heightCm: h, pcsPerCarton: pcs,
          grossWeightKg: kg ?? null,
          isDefault: options.length === 0,
        });
        changed = true;
        result.cartonsAdded += 1;
      }
      if (changed) await Product.updateOne({ _id: productId }, { $set: { cartonOptions: options } });
    }
    return result;
  }

  async costsForProduct(productId: string) {
    return PurchaseCost.find({ product: productId }).sort({ createdAt: -1 }).limit(100).lean();
  }
}

export const priceRequestReplyService = new PriceRequestReplyService();
