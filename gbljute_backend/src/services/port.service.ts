import { Port, type IPort } from "../models/port.model.js";
import { ApiError } from "../utils/api-error.js";

type PortInput = Partial<Pick<IPort, "name" | "code" | "city" | "country" | "currency" | "charges" | "note" | "active" | "isDefault" | "sortOrder">>;

const ORDER = { sortOrder: 1, name: 1 } as const;

type PortRecord = Pick<IPort, "name" | "code" | "city" | "country" | "currency" | "charges" | "note" | "isDefault"> & { _id: unknown };

export class PortService {
  /** Ports buyers can choose. Charges without amounts for buyers who may not see prices. */
  async listActive(showPrices: boolean): Promise<Array<Record<string, unknown>>> {
    const ports = await Port.find({ active: true }).sort(ORDER).lean<PortRecord[]>();
    return ports.map((port) => ({
      _id: port._id,
      name: port.name,
      code: port.code,
      city: port.city,
      country: port.country,
      currency: port.currency,
      note: port.note,
      isDefault: port.isDefault,
      charges: port.charges.map(({ amount, ...charge }) => (showPrices ? { ...charge, amount } : charge)),
    }));
  }

  async listAll() {
    return Port.find().sort(ORDER).lean();
  }

  async get(id: string) {
    const port = await Port.findById(id).lean();
    if (!port) throw new ApiError(404, "Port not found", "PORT_NOT_FOUND");
    return port;
  }

  /** The port a quotation uses: the one asked for, if active, else the default port, else none. */
  async forQuotation(id?: string | null) {
    if (id) {
      const port = await Port.findOne({ _id: id, active: true }).lean();
      if (!port) throw new ApiError(400, "This loading port is not available", "PORT_NOT_AVAILABLE");
      return port;
    }
    return Port.findOne({ active: true, isDefault: true }).lean();
  }

  async create(body: PortInput) {
    const port = await Port.create({ ...body, code: body.code || undefined }).catch(duplicateCode);
    if (port.isDefault) await this.onlyDefault(String(port._id));
    return port;
  }

  async update(id: string, body: PortInput) {
    const patch: Record<string, unknown> = { ...body };
    if (body.code === "") patch.$unset = { code: 1 };
    if (body.code === "") delete patch.code;
    const port = await Port.findByIdAndUpdate(id, patch, { new: true, runValidators: true }).catch(duplicateCode);
    if (!port) throw new ApiError(404, "Port not found", "PORT_NOT_FOUND");
    if (port.isDefault) await this.onlyDefault(String(port._id));
    return port;
  }

  /** Quotations keep their own copy of the port, so removing one never changes old quotes. */
  async remove(id: string) {
    const port = await Port.findByIdAndDelete(id);
    if (!port) throw new ApiError(404, "Port not found", "PORT_NOT_FOUND");
    return { id };
  }

  private async onlyDefault(id: string) {
    await Port.updateMany({ _id: { $ne: id }, isDefault: true }, { isDefault: false });
  }
}

function duplicateCode(error: unknown): never {
  if ((error as { code?: number })?.code === 11000) {
    throw new ApiError(409, "Another port already uses this code", "PORT_CODE_TAKEN");
  }
  throw error;
}

export const portService = new PortService();
