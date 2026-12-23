import { requirePermission } from "../middlewares/permission.middleware.js";
import { z } from "zod";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import { Router } from "express";
import { productController } from "../container.js";
import { authMiddleware, optionalAuthMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  getProductsQuerySchema,
  searchProductsQuerySchema,
  createProductSchema,
  updateProductSchema,
  productParamsSchema,
  productSlugParamsSchema,
  productIdParamsSchema,
  catalogListQuerySchema,
  toggleNewArrivalSchema,
  bulkToggleNewArrivalSchema,
  productDiscountSchema,
  bulkDiscountSchema,
  productByPathQuerySchema,
  relatedProductsSchema,
} from "../validations/product.validation.js";

const router = Router();
router.use((req, res, next) => req.method === "GET" ? optionalAuthMiddleware(req, res, next) : next());

router.post("/import-csv", writeLimiter, authMiddleware, requirePermission("products:edit"),
  validate(z.object({ body: z.object({ csv: z.string().min(1).max(400000), apply: z.boolean().default(false) }) })),
  productController.importCsv);
router.post("/import-rows", writeLimiter, authMiddleware, requirePermission("products:edit"),
  validate(z.object({ body: z.object({
    rows: z.array(z.object({
      row: z.number().int().min(1).max(100000),
      values: z.record(z.string().max(40), z.string().max(5000)),
    })).min(1, "The sheet has no product rows").max(500, "Import at most 500 rows at a time"),
    apply: z.boolean().default(false),
  }) })),
  productController.importRows);
router.get("/", validate(getProductsQuerySchema), productController.getAllProducts);
router.get(
  "/prices",
  validate(z.object({ query: z.object({ ids: z.string().regex(/^[a-f0-9]{24}(,[a-f0-9]{24}){0,59}$/i, "Up to 60 product ids") }) })),
  productController.getPrices,
);
router.get("/search", validate(searchProductsQuerySchema), productController.searchProducts);
router.get(
  "/best-sellers",
  validate(catalogListQuerySchema),
  productController.getBestSellers,
);
router.get(
  "/new-arrivals",
  validate(catalogListQuerySchema),
  productController.getNewArrivals,
);
router.get(
  "/slug/:slug",
  validate(productSlugParamsSchema),
  productController.getProductBySlug,
);
router.get(
  "/by-path",
  validate(productByPathQuerySchema),
  productController.getProductByPath,
);
router.patch(
  "/bulk-toggle-new-arrival",
  authMiddleware,
  requirePermission("products:edit"),
  validate(bulkToggleNewArrivalSchema),
  productController.bulkToggleNewArrival,
);
router.patch(
  "/bulk-discount",
  authMiddleware,
  requirePermission("products:edit"),
  validate(bulkDiscountSchema),
  productController.bulkSetDiscount,
);
router.patch(
  "/:id/toggle-new-arrival",
  authMiddleware,
  requirePermission("products:edit"),
  validate(toggleNewArrivalSchema),
  productController.toggleNewArrival,
);
router.patch(
  "/:id/discount",
  authMiddleware,
  requirePermission("products:edit"),
  validate(productDiscountSchema),
  productController.setDiscount,
);
router.get(
  "/:id/related",
  validate(relatedProductsSchema),
  productController.getRelatedProducts,
);
router.get("/:id", validate(productParamsSchema), productController.getProductById);

router.post(
  "/",
  authMiddleware,
  requirePermission("products:edit"),
  validate(createProductSchema),
  productController.createProduct,
);
router.patch(
  "/:id",
  authMiddleware,
  requirePermission("products:edit"),
  validate(updateProductSchema),
  productController.updateProduct,
);
router.put(
  "/:id",
  authMiddleware,
  requirePermission("products:edit"),
  validate(updateProductSchema),
  productController.updateProduct,
);
router.delete(
  "/:id",
  authMiddleware,
  requirePermission("products:edit"),
  validate(productIdParamsSchema),
  productController.deleteProduct,
);

export default router;
