import { DesignTemplate } from "../models/design-template.model.js";
import { ApiError } from "../utils/api-error.js";
import {
  destroyRemovedCloudinaryUrls,
  mediaUrlsFromTemplate,
} from "./upload.service.js";

export class TemplateService {
  async list(query: { category?: string; isActive?: string; includeInactive?: string }) {
    const filter: Record<string, unknown> = {};
    if (query.category) filter.category = query.category;
    if (query.isActive === "true") filter.isActive = true;
    if (query.isActive === "false") filter.isActive = false;
    if (query.includeInactive !== "true" && query.isActive === undefined) {
      filter.isActive = true;
    }
    return DesignTemplate.find(filter).sort({ updatedAt: -1 }).lean();
  }

  async getById(id: string) {
    const doc = await DesignTemplate.findById(id);
    if (!doc) throw new ApiError(404, "Template not found");
    return doc;
  }

  async listByCategory(category: string) {
    return this.list({ category });
  }

  async create(body: Record<string, unknown>, userId?: string) {
    return DesignTemplate.create({
      ...body,
      ...(userId ? { createdBy: userId } : {}),
    });
  }

  async update(id: string, body: Record<string, unknown>) {
    const existing = await DesignTemplate.findById(id).lean();
    if (!existing) throw new ApiError(404, "Template not found");
    const doc = await DesignTemplate.findByIdAndUpdate(id, body, { new: true });
    if (!doc) throw new ApiError(404, "Template not found");
    await destroyRemovedCloudinaryUrls(mediaUrlsFromTemplate(existing), mediaUrlsFromTemplate(doc));
    return doc;
  }

  async remove(id: string) {
    const doc = await DesignTemplate.findByIdAndDelete(id);
    if (!doc) throw new ApiError(404, "Template not found");
    await destroyRemovedCloudinaryUrls(mediaUrlsFromTemplate(doc), []);
    return { deleted: true };
  }
}

export const templateService = new TemplateService();
