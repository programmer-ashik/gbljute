import { Router } from "express";
import { cmsController } from "../controllers/cms.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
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
const adminWrite = [writeLimiter, authMiddleware, authorize("admin")] as const;
const adminRead = [authMiddleware, authorize("admin")] as const;

router.get("/public", validate(cmsLangQuerySchema), cmsController.getPublic);
router.get("/blogs", validate(blogListQuerySchema), cmsController.listBlogsPublic);
router.get("/blogs/slug/:slug", validate(blogSlugParamsSchema), cmsController.getBlogPublic);

router.get("/settings", ...adminRead, cmsController.getSettings);
router.patch("/settings", ...adminWrite, validate(updateSiteSettingsSchema), cmsController.updateSettings);

router.get("/banners", ...adminRead, cmsController.listBanners);
router.post("/banners", ...adminWrite, validate(createBannerSchema), cmsController.createBanner);
router.patch("/banners/:id", ...adminWrite, validate(updateBannerSchema), cmsController.updateBanner);
router.delete("/banners/:id", ...adminWrite, validate(cmsIdParamsSchema), cmsController.deleteBanner);

router.get("/catalogue-rail", ...adminRead, cmsController.listCatalogueRail);
router.post("/catalogue-rail", ...adminWrite, validate(createCatalogueRailSchema), cmsController.createCatalogueRail);
router.patch("/catalogue-rail/:id", ...adminWrite, validate(updateCatalogueRailSchema), cmsController.updateCatalogueRail);
router.delete("/catalogue-rail/:id", ...adminWrite, validate(cmsIdParamsSchema), cmsController.deleteCatalogueRail);

router.get("/nav", ...adminRead, cmsController.listNav);
router.post("/nav", ...adminWrite, validate(createNavSchema), cmsController.createNav);
router.patch("/nav/:id", ...adminWrite, validate(updateNavSchema), cmsController.updateNav);
router.delete("/nav/:id", ...adminWrite, validate(cmsIdParamsSchema), cmsController.deleteNav);

router.get("/certificates", ...adminRead, cmsController.listCertificates);
router.post(
  "/certificates",
  ...adminWrite,
  validate(createCertificateSchema),
  cmsController.createCertificate,
);
router.patch(
  "/certificates/:id",
  ...adminWrite,
  validate(updateCertificateSchema),
  cmsController.updateCertificate,
);
router.delete(
  "/certificates/:id",
  ...adminWrite,
  validate(cmsIdParamsSchema),
  cmsController.deleteCertificate,
);

router.get("/partners", ...adminRead, cmsController.listPartners);
router.post("/partners", ...adminWrite, validate(createPartnerSchema), cmsController.createPartner);
router.patch("/partners/:id", ...adminWrite, validate(updatePartnerSchema), cmsController.updatePartner);
router.delete("/partners/:id", ...adminWrite, validate(cmsIdParamsSchema), cmsController.deletePartner);

router.get("/admin/blogs", ...adminRead, cmsController.listBlogsAdmin);
router.post("/admin/blogs", ...adminWrite, validate(createBlogSchema), cmsController.createBlog);
router.patch("/admin/blogs/:id", ...adminWrite, validate(updateBlogSchema), cmsController.updateBlog);
router.delete("/admin/blogs/:id", ...adminWrite, validate(cmsIdParamsSchema), cmsController.deleteBlog);

export default router;
