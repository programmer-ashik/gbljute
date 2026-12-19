import { requirePermission } from "../middlewares/permission.middleware.js";
import { Router } from "express";
import { cmsController } from "../controllers/cms.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import {
  blogListQuerySchema,
  blogSlugParamsSchema,
  cmsIdParamsSchema,
  cmsLangQuerySchema,
  createBannerSchema,
  createCatalogueRailSchema,
  createBlogSchema,
  createCertificateSchema,
  createNavSchema,
  createPartnerSchema,
  updateBannerSchema,
  updateCatalogueRailSchema,
  updateBlogSchema,
  updateCertificateSchema,
  updateNavSchema,
  updatePartnerSchema,
  updateSiteSettingsSchema,
} from "../validations/cms.validation.js";

const router = Router();
const adminWrite = [writeLimiter, authMiddleware] as const;
const adminRead = [authMiddleware] as const;

router.get("/public", validate(cmsLangQuerySchema), cmsController.getPublic);
router.get("/blogs", validate(blogListQuerySchema), cmsController.listBlogsPublic);
router.get("/blogs/slug/:slug", validate(blogSlugParamsSchema), cmsController.getBlogPublic);

router.get("/settings", ...adminRead, requirePermission("content:view"), cmsController.getSettings);
router.patch("/settings", ...adminWrite, requirePermission("content:edit"), validate(updateSiteSettingsSchema), cmsController.updateSettings);

router.get("/banners", ...adminRead, requirePermission("content:view"), cmsController.listBanners);
router.post("/banners", ...adminWrite, requirePermission("content:edit"), validate(createBannerSchema), cmsController.createBanner);
router.patch("/banners/:id", ...adminWrite, requirePermission("content:edit"), validate(updateBannerSchema), cmsController.updateBanner);
router.delete("/banners/:id", ...adminWrite, requirePermission("content:edit"), validate(cmsIdParamsSchema), cmsController.deleteBanner);

router.get("/catalogue-rail", ...adminRead, requirePermission("content:view"), cmsController.listCatalogueRail);
router.post("/catalogue-rail", ...adminWrite, requirePermission("content:edit"), validate(createCatalogueRailSchema), cmsController.createCatalogueRail);
router.patch("/catalogue-rail/:id", ...adminWrite, requirePermission("content:edit"), validate(updateCatalogueRailSchema), cmsController.updateCatalogueRail);
router.delete("/catalogue-rail/:id", ...adminWrite, requirePermission("content:edit"), validate(cmsIdParamsSchema), cmsController.deleteCatalogueRail);

router.get("/nav", ...adminRead, requirePermission("content:view"), cmsController.listNav);
router.post("/nav", ...adminWrite, requirePermission("content:edit"), validate(createNavSchema), cmsController.createNav);
router.patch("/nav/:id", ...adminWrite, requirePermission("content:edit"), validate(updateNavSchema), cmsController.updateNav);
router.delete("/nav/:id", ...adminWrite, requirePermission("content:edit"), validate(cmsIdParamsSchema), cmsController.deleteNav);

router.get("/certificates", ...adminRead, requirePermission("content:view"), cmsController.listCertificates);
router.post(
  "/certificates",
  ...adminWrite, requirePermission("content:edit"),
  validate(createCertificateSchema),
  cmsController.createCertificate,
);
router.patch(
  "/certificates/:id",
  ...adminWrite, requirePermission("content:edit"),
  validate(updateCertificateSchema),
  cmsController.updateCertificate,
);
router.delete(
  "/certificates/:id",
  ...adminWrite, requirePermission("content:edit"),
  validate(cmsIdParamsSchema),
  cmsController.deleteCertificate,
);

router.get("/partners", ...adminRead, requirePermission("content:view"), cmsController.listPartners);
router.post("/partners", ...adminWrite, requirePermission("content:edit"), validate(createPartnerSchema), cmsController.createPartner);
router.patch("/partners/:id", ...adminWrite, requirePermission("content:edit"), validate(updatePartnerSchema), cmsController.updatePartner);
router.delete("/partners/:id", ...adminWrite, requirePermission("content:edit"), validate(cmsIdParamsSchema), cmsController.deletePartner);

router.get("/admin/blogs", ...adminRead, requirePermission("content:view"), cmsController.listBlogsAdmin);
router.post("/admin/blogs", ...adminWrite, requirePermission("content:edit"), validate(createBlogSchema), cmsController.createBlog);
router.patch("/admin/blogs/:id", ...adminWrite, requirePermission("content:edit"), validate(updateBlogSchema), cmsController.updateBlog);
router.delete("/admin/blogs/:id", ...adminWrite, requirePermission("content:edit"), validate(cmsIdParamsSchema), cmsController.deleteBlog);

export default router;
