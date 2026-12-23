import { Supplier, type ISupplier } from "../models/supplier.model.js";
import { PriceRequest } from "../models/price-request.model.js";
import { ApiError } from "../utils/api-error.js";

export type SupplierInput = Partial<
  Pick<ISupplier, "name" | "contactName" | "phone" | "whatsapp" | "email" | "address" | "country" | "notes" | "active">
> & { categories?: string[] };

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export class SupplierService {
  async list(search?: string) {
    const filter = search?.trim()
      ? { $or: ["name", "contactName", "email", "phone"].map((field) => ({ [field]: new RegExp(escapeRegex(search.trim()), "i") })) }
      : {};
    return Supplier.find(filter).sort({ active: -1, name: 1 }).populate("categories", "name slug").lean();
  }

  async create(body: SupplierInput) {
    return Supplier.create(body);
  }

  async update(id: string, body: SupplierInput) {
    const supplier = await Supplier.findByIdAndUpdate(id, body, { new: true, runValidators: true });
    if (!supplier) throw new ApiError(404, "Factory not found", "SUPPLIER_NOT_FOUND");
    return supplier;
  }

  /** A factory on a price request is kept: hide it instead, so the request history stays complete. */
  async remove(id: string) {
    if (await PriceRequest.exists({ "suppliers.supplier": id })) {
      throw new ApiError(409, "This factory is on a price request. Mark it inactive instead of deleting it.", "SUPPLIER_IN_USE");
    }
    const supplier = await Supplier.findByIdAndDelete(id);
    if (!supplier) throw new ApiError(404, "Factory not found", "SUPPLIER_NOT_FOUND");
    return { deleted: true };
  }
}

export const supplierService = new SupplierService();
