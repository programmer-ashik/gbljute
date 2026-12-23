import mongoose from "mongoose";
import { Product, type IProduct } from "../models/product.model.js";
import { Supplier } from "../models/supplier.model.js";
import {
  PriceRequest,
  type IPriceRequest,
  type IPriceRequestLine,
  type PriceRequestStatus,
} from "../models/price-request.model.js";
import { catalogueTaxonomy } from "./family-catalogue.service.js";
import { formatShapeSize, productShape, sizeOf } from "../utils/product-shape.js";
import { setPieceRows, setContentsShort } from "../utils/set-contents.js";
import { ApiError } from "../utils/api-error.js";
import {
  buildPriceRequestWorkbook,
  priceRequestFileName,
  stripBrand,
  type ImageLoader,
} from "../utils/price-request-excel.js";

export interface LineInput {
  productId: string;
  sku?: string;
  printFinish?: string;
  packing?: string;
  note?: string;
}

export interface PriceRequestInput {
  title: string;
  portName?: string;
  tiers?: number[];
  deadline?: string | null;
  replyTo?: string;
  packing?: string;
  notes?: string;
  lines?: LineInput[];
  supplierIds?: string[];
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const imageUrl = (image?: string | { url?: string } | null) => (typeof image === "string" ? image : image?.url) || undefined;
const lineKey = (productId: string, sku?: string) => `${productId}::${sku ?? ""}`;

type ProductDoc = Pick<
  IProduct,
  "name" | "itemCode" | "sku" | "images" | "variants" | "materials" | "gsm" | "shape" | "unitType" | "setContents" |
  "widthCm" | "heightCm" | "depthCm" | "dimensions" | "category" | "subcategory"
> & { _id: mongoose.Types.ObjectId };

const PRODUCT_FIELDS =
  "name itemCode sku images variants.sku variants.title variants.sizeName variants.color variants.colorName variants.images " +
  "variants.widthCm variants.heightCm variants.depthCm variants.dimensions materials gsm shape unitType setContents " +
  "widthCm heightCm depthCm dimensions category subcategory isActive lifecycle";

/** Product facts for one request line, in English and without our brand. */
function snapshot(product: ProductDoc, categorySlugs: string[], sku?: string): Omit<IPriceRequestLine, "_id" | "printFinish" | "packing" | "note"> {
  const variant = sku ? product.variants?.find((v) => v.sku === sku) : undefined;
  if (sku && !variant) throw new ApiError(400, `Variant ${sku} is no longer on ${product.name}`, "VARIANT_NOT_FOUND");
  const shape = productShape(product.shape, categorySlugs);
  const variantSize = sizeOf(variant);
  const size = formatShapeSize(shape, variantSize, "en") ? variantSize : sizeOf(product);
  // Flat items (rugs, mats) show W × L; a factory also needs the thickness.
  const thickness = shape === "flat" && size.d ? `, ${String(size.d)} cm thick` : "";
  const sizeText = formatShapeSize(shape, size, "en") + (formatShapeSize(shape, size, "en") ? thickness : "");
  // Size name only (Large, Medium…): colour and size have their own columns; titles often repeat the product name.
  const sizeName = stripBrand(variant?.sizeName?.en);
  const variantLabel = /^(one( size)?|single|default|standard)?$/i.test(sizeName) || /\d\s*[x×]\s*\d/i.test(sizeName) ? "" : sizeName;
  const material = [product.materials?.en, product.gsm ? `${product.gsm} g/m²` : ""].filter(Boolean).join(", ");
  const pieces = product.unitType === "set" ? setPieceRows(product.setContents, "en") : [];
  const setText = pieces.length
    ? `${setContentsShort(product.setContents, "en")}: ` +
      pieces.map((piece) => {
        const size = formatShapeSize(shape, { w: piece.widthCm, h: piece.heightCm, d: piece.depthCm }, "en");
        return size ? `${piece.size}: ${size}` : piece.size;
      }).join("; ")
    : "";
  const name = stripBrand(product.name);
  return {
    product: product._id,
    sku: variant?.sku,
    refCode: variant?.sku || product.itemCode || product.sku || String(product._id),
    name: variantLabel && !name.toLowerCase().includes(variantLabel.toLowerCase()) ? `${name} – ${variantLabel}` : name,
    photo: imageUrl(variant?.images?.[0]) ?? imageUrl(product.images?.[0]),
    material: stripBrand(material),
    sizeText,
    colour: stripBrand(variant?.colorName?.en || variant?.color || ""),
    setText,
  };
}

/** Small JPEG thumbnails: Cloudinary resizes on the fly; other hosts are used when PNG or JPEG. */
export const loadThumbnail: ImageLoader = async (url) => {
  const thumb = url.includes("res.cloudinary.com/") && url.includes("/image/upload/")
    ? url.replace("/image/upload/", "/image/upload/c_pad,w_160,h_160,b_white,f_jpg,q_80/")
    : url;
  if (!/^https:\/\//i.test(thumb)) return null;
  const response = await fetch(thumb, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return null;
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > 3_000_000) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return { buffer, extension: "jpeg" };
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return { buffer, extension: "png" };
  return null;
};

export class PriceRequestService {
  async list(input: { page: number; limit: number; status?: PriceRequestStatus; search?: string }): Promise<{
    data: Array<Record<string, unknown>>; total: number; page: number; limit: number;
  }> {
    const filter: Record<string, unknown> = {};
    if (input.status) filter.status = input.status;
    if (input.search?.trim()) {
      const re = new RegExp(escapeRegex(input.search.trim()), "i");
      filter.$or = [{ number: re }, { title: re }, { "suppliers.name": re }];
    }
    const [rows, total] = await Promise.all([
      PriceRequest.find(filter)
        .select("number title status portName tiers deadline suppliers sentAt createdAt updatedAt lines._id")
        .sort({ createdAt: -1 })
        .skip((input.page - 1) * input.limit)
        .limit(input.limit)
        .lean<Array<Record<string, unknown> & { lines?: unknown[] }>>(),
      PriceRequest.countDocuments(filter),
    ]);
    return {
      data: rows.map(({ lines, ...row }) => ({ ...row, lineCount: lines?.length ?? 0 })),
      total,
      page: input.page,
      limit: input.limit,
    };
  }

  async get(id: string) {
    const request = await PriceRequest.findById(id).lean();
    if (!request) throw new ApiError(404, "Price request not found", "PRICE_REQUEST_NOT_FOUND");
    return request;
  }

  /** Products for the picker: code, name, photo and each variant's size and colour. */
  async productOptions(input: { search?: string; category?: string; limit: number }) {
    const clauses: Record<string, unknown>[] = [{ lifecycle: { $ne: "archived" } }];
    if (input.search?.trim()) {
      const re = new RegExp(escapeRegex(input.search.trim()), "i");
      clauses.push({ $or: [{ name: re }, { itemCode: re }, { sku: re }, { "variants.sku": re }] });
    }
    const taxonomy = await catalogueTaxonomy();
    if (input.category) {
      const ids = taxonomy
        .filter((entry) => String(entry.row._id) === input.category || entry.path.some((node) => String(node._id) === input.category))
        .map((entry) => entry.row._id);
      clauses.push({ $or: [{ category: { $in: ids } }, { subcategory: { $in: ids } }] });
    }
    const products = await Product.find({ $and: clauses }).select(PRODUCT_FIELDS).sort({ itemCode: 1 }).limit(input.limit).lean<ProductDoc[]>();
    const slugsOf = this.slugLookup(taxonomy);
    return products.map((product) => {
      const slugs = slugsOf(product);
      const base = snapshot(product, slugs);
      return {
        productId: String(product._id),
        itemCode: product.itemCode,
        name: base.name,
        photo: base.photo,
        variants: (product.variants ?? []).map((variant) => {
          const line = snapshot(product, slugs, variant.sku);
          return { sku: variant.sku, label: line.name, sizeText: line.sizeText, colour: line.colour };
        }),
        sizeText: base.sizeText,
      };
    });
  }

  private slugLookup(taxonomy: Awaited<ReturnType<typeof catalogueTaxonomy>>) {
    const byId = new Map(taxonomy.map((entry) => [String(entry.row._id), entry]));
    return (product: Pick<ProductDoc, "category" | "subcategory">) =>
      (byId.get(String(product.subcategory ?? product.category))?.path ?? []).map((node) => node.slug);
  }

  /** Lines for a save: existing lines keep their snapshot; new ones are read from the product now. */
  private async buildLines(inputs: LineInput[], existing: IPriceRequestLine[] = []) {
    const seen = new Set<string>();
    for (const line of inputs) {
      const key = lineKey(line.productId, line.sku);
      if (seen.has(key)) throw new ApiError(400, "The same product or variant is on the request twice", "DUPLICATE_LINE");
      seen.add(key);
    }
    const kept = new Map(existing.map((line) => [lineKey(String(line.product), line.sku), line]));
    const missing = [...new Set(inputs.filter((line) => !kept.has(lineKey(line.productId, line.sku))).map((line) => line.productId))];
    const products = missing.length
      ? await Product.find({ _id: { $in: missing } }).select(PRODUCT_FIELDS).lean<ProductDoc[]>()
      : [];
    const byId = new Map(products.map((product) => [String(product._id), product]));
    const slugsOf = products.length ? this.slugLookup(await catalogueTaxonomy()) : () => [];
    return inputs.map((input) => {
      const editable = { printFinish: input.printFinish ?? "", packing: input.packing ?? "", note: input.note ?? "" };
      const old = kept.get(lineKey(input.productId, input.sku));
      if (old) return { ...old, ...editable };
      const product = byId.get(input.productId);
      if (!product) throw new ApiError(400, "A product on this request no longer exists", "PRODUCT_NOT_FOUND");
      return { ...snapshot(product, slugsOf(product), input.sku || undefined), ...editable };
    });
  }

  private async buildSuppliers(ids: string[], existing: IPriceRequest["suppliers"] = []) {
    const unique = [...new Set(ids)];
    const suppliers = unique.length ? await Supplier.find({ _id: { $in: unique } }).select("name").lean() : [];
    if (suppliers.length !== unique.length) throw new ApiError(400, "A chosen factory no longer exists", "SUPPLIER_NOT_FOUND");
    const before = new Map(existing.map((entry) => [String(entry.supplier), entry]));
    return unique.map((id) => {
      const supplier = suppliers.find((s) => String(s._id) === id)!;
      return { supplier: supplier._id, name: supplier.name, downloadedAt: before.get(id)?.downloadedAt };
    });
  }

  private async nextNumber() {
    const prefix = `FPR-${new Date().getUTCFullYear()}-`;
    const last = await PriceRequest.findOne({ number: { $regex: `^${prefix}\\d+$` } }).sort({ number: -1 }).select("number").lean();
    const next = last ? Number(last.number.slice(prefix.length)) + 1 : 1;
    return `${prefix}${String(next).padStart(3, "0")}`;
  }

  async create(body: PriceRequestInput, userId?: string) {
    const lines = await this.buildLines(body.lines ?? []);
    const suppliers = await this.buildSuppliers(body.supplierIds ?? []);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await PriceRequest.create({
          number: await this.nextNumber(),
          title: body.title,
          portName: body.portName ?? "",
          tiers: body.tiers?.length ? body.tiers : undefined,
          deadline: body.deadline ? new Date(body.deadline) : undefined,
          replyTo: body.replyTo,
          packing: body.packing,
          notes: body.notes,
          lines,
          suppliers,
          createdBy: userId,
        });
      } catch (error) {
        // Two requests saved at the same moment: take the next number.
        if ((error as { code?: number }).code !== 11000 || attempt === 2) throw error;
      }
    }
    throw new ApiError(500, "Could not number the request");
  }

  async update(id: string, body: Partial<PriceRequestInput>) {
    const request = await PriceRequest.findById(id);
    if (!request) throw new ApiError(404, "Price request not found", "PRICE_REQUEST_NOT_FOUND");
    if (body.title !== undefined) request.title = body.title;
    if (body.portName !== undefined) request.portName = body.portName;
    if (body.tiers !== undefined) request.tiers = body.tiers.length ? body.tiers : [500, 1000, 5000];
    if (body.deadline !== undefined) request.deadline = body.deadline ? new Date(body.deadline) : undefined;
    if (body.replyTo !== undefined) request.replyTo = body.replyTo;
    if (body.packing !== undefined) request.packing = body.packing;
    if (body.notes !== undefined) request.notes = body.notes;
    if (body.lines !== undefined) {
      request.set("lines", await this.buildLines(body.lines, request.toObject().lines));
    }
    if (body.supplierIds !== undefined) {
      request.set("suppliers", await this.buildSuppliers(body.supplierIds, request.toObject().suppliers));
    }
    await request.save();
    return request.toObject();
  }

  async setStatus(id: string, status: PriceRequestStatus) {
    const patch: Record<string, unknown> = { status };
    if (status === "sent") patch.sentAt = new Date();
    const request = await PriceRequest.findByIdAndUpdate(id, patch, { new: true }).lean();
    if (!request) throw new ApiError(404, "Price request not found", "PRICE_REQUEST_NOT_FOUND");
    return request;
  }

  async remove(id: string) {
    const request = await PriceRequest.findByIdAndDelete(id);
    if (!request) throw new ApiError(404, "Price request not found", "PRICE_REQUEST_NOT_FOUND");
    return { deleted: true };
  }

  /** The Excel file for one factory on the request. */
  async excel(id: string, supplierId: string) {
    const request = await PriceRequest.findById(id).lean();
    if (!request) throw new ApiError(404, "Price request not found", "PRICE_REQUEST_NOT_FOUND");
    const entry = request.suppliers.find((s) => String(s.supplier) === supplierId);
    if (!entry) throw new ApiError(400, "Add this factory to the request first", "SUPPLIER_NOT_ON_REQUEST");
    if (!request.lines.length) throw new ApiError(400, "Add at least one product first", "NO_LINES");
    const supplier = await Supplier.findById(supplierId).select("name").lean();
    const name = supplier?.name ?? entry.name;
    const workbook = await buildPriceRequestWorkbook(
      {
        id: String(request._id),
        number: request.number,
        title: request.title,
        portName: request.portName,
        tiers: request.tiers,
        deadline: request.deadline,
        replyTo: request.replyTo,
        packing: request.packing,
        notes: request.notes,
        createdAt: request.createdAt,
        lines: request.lines.map((line) => ({ ...line, id: String(line._id) })),
      },
      { id: supplierId, name },
      loadThumbnail,
    );
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    await PriceRequest.updateOne(
      { _id: request._id, "suppliers.supplier": entry.supplier },
      { $set: { "suppliers.$.downloadedAt": new Date() } },
    );
    return { buffer, fileName: priceRequestFileName(request.number, name) };
  }
}

export const priceRequestService = new PriceRequestService();
