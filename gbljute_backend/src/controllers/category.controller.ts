import { Request, Response } from "express";
import { CategoryService } from "../services/category.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import { param } from "../utils/params.js";
import { ApiError } from "../utils/api-error.js";

const language = (req: Request) => req.language ?? "en";

const actorId = (req: Request) => {
  if (!req.user?.id) {
    throw new ApiError(401, "Unauthorized", "UNAUTHORIZED");
  }
  return req.user.id;
};

const isAdmin = (req: Request) =>
  req.user?.role === "admin" || req.user?.role === "super_admin";

export class CategoryController {
  constructor(private categoryService: CategoryService) {}

  createCategory = asyncHandler(async (req: Request, res: Response) => {
    const category = await this.categoryService.createCategory(req.body);
    res.status(201).json({ success: true, data: category });
  });

  getAllCategories = asyncHandler(async (req: Request, res: Response) => {
    const query = req.query as {
      page?: string;
      limit?: string;
      search?: string;
      isActive?: boolean;
      parentCategory?: string;
      parentOnly?: boolean;
      includeDeleted?: boolean;
      includeInactive?: boolean;
    };

    const admin = isAdmin(req);
    const result = await this.categoryService.getAllCategories(
      {
        page: query.page ? Number(query.page) : undefined,
        limit: query.limit ? Number(query.limit) : undefined,
        search: query.search,
        isActive: admin ? query.isActive : true,
        parentCategory: query.parentCategory,
        parentOnly: query.parentOnly,
        includeDeleted: Boolean(admin && query.includeDeleted),
        includeInactive: Boolean(
          admin && (query.includeInactive || query.isActive === false),
        ),
      },
      language(req),
    );

    res.status(200).json({ success: true, data: result });
  });

  getCategoryTree = asyncHandler(async (req: Request, res: Response) => {
    const tree = await this.categoryService.getCategoryTree(language(req), isAdmin(req));
    res.status(200).json({ success: true, data: tree });
  });

  getCategoryById = asyncHandler(async (req: Request, res: Response) => {
    const category = await this.categoryService.getCategoryById(
      param(req, "id"),
      language(req),
      { includeDeleted: isAdmin(req) },
    );
    res.status(200).json({ success: true, data: category });
  });

  updateCategory = asyncHandler(async (req: Request, res: Response) => {
    const category = await this.categoryService.updateCategory(
      param(req, "id"),
      req.body,
    );
    res.status(200).json({ success: true, data: category });
  });

  toggleCategoryStatus = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.categoryService.toggleCategoryStatus(
      param(req, "id"),
      req.body.status,
    );
    res.status(200).json({
      success: true,
      data: result.category,
      warning: result.warning,
      affectedChildren: result.affectedChildren,
    });
  });

  softDeleteCategory = asyncHandler(async (req: Request, res: Response) => {
    const category = await this.categoryService.softDeleteCategory(
      param(req, "id"),
      actorId(req),
      {
        forceDelete: req.body?.forceDelete,
        reassignTo: req.body?.reassignTo,
      },
    );
    res.status(200).json({ success: true, data: category });
  });

  restoreCategory = asyncHandler(async (req: Request, res: Response) => {
    const category = await this.categoryService.restoreCategory(
      param(req, "id"),
      actorId(req),
    );
    res.status(200).json({ success: true, data: category });
  });

  permanentDelete = asyncHandler(async (req: Request, res: Response) => {
    await this.categoryService.permanentDeleteCategory(param(req, "id"), {
      forceDelete: req.body?.forceDelete,
      reassignTo: req.body?.reassignTo,
    });
    res.status(204).json({ success: true });
  });

  getSubCategories = asyncHandler(async (req: Request, res: Response) => {
    const categories = await this.categoryService.getSubCategories(
      param(req, "id"),
      language(req),
      { includeInactive: isAdmin(req) },
    );
    res.status(200).json({ success: true, data: categories });
  });

  bulkToggleStatus = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.categoryService.bulkToggleStatus(
      req.body.ids,
      req.body.status,
    );
    res.status(200).json({ success: true, data: result });
  });

  bulkDelete = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.categoryService.bulkDelete(
      req.body.ids,
      actorId(req),
      {
        reassignTo: req.body.reassignTo,
        forceDelete: req.body.forceDelete,
      },
    );
    res.status(200).json({ success: true, data: result });
  });

  bulkRestore = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.categoryService.bulkRestore(
      req.body.ids,
      actorId(req),
    );
    res.status(200).json({ success: true, data: result });
  });

  getCategoryStats = asyncHandler(async (req: Request, res: Response) => {
    const stats = await this.categoryService.getCategoryStats(param(req, "id"));
    res.status(200).json({ success: true, data: stats });
  });

  getDashboardStats = asyncHandler(async (_req: Request, res: Response) => {
    const stats = await this.categoryService.getDashboardStats();
    res.status(200).json({ success: true, data: stats });
  });

  getDeletedCategories = asyncHandler(async (req: Request, res: Response) => {
    const query = req.query as { page?: string; limit?: string };
    const result = await this.categoryService.getDeletedCategories(
      {
        page: query.page ? Number(query.page) : undefined,
        limit: query.limit ? Number(query.limit) : undefined,
      },
      language(req),
    );
    res.status(200).json({ success: true, data: result });
  });

  getCategoryAnalytics = asyncHandler(async (req: Request, res: Response) => {
    const analytics = await this.categoryService.getCategoryAnalytics(
      language(req),
    );
    res.status(200).json({ success: true, data: analytics });
  });
}
