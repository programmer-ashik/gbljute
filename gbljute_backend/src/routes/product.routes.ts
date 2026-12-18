import { z } from "zod";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import { Router } from "express";
import { productController } from "../container.js";
import { authMiddleware, optionalAuthMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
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

router.post("/import-csv", writeLimiter, authMiddleware, authorize("admin"),
  validate(z.object({ body: z.object({ csv: z.string().min(1).max(400000), apply: z.boolean().default(false) }) })),
  productController.importCsv);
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
  authorize("admin"),
  validate(bulkToggleNewArrivalSchema),
  productController.bulkToggleNewArrival,
);
router.patch(
  "/bulk-discount",
  authMiddleware,
  authorize("admin"),
  validate(bulkDiscountSchema),
  productController.bulkSetDiscount,
);
router.patch(
  "/:id/toggle-new-arrival",
  authMiddleware,
  authorize("admin"),
  validate(toggleNewArrivalSchema),
  productController.toggleNewArrival,
);
router.patch(
  "/:id/discount",
  authMiddleware,
  authorize("admin"),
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
  authorize("admin"),
  validate(createProductSchema),
  productController.createProduct,
);
router.patch(
  "/:id",
  authMiddleware,
  authorize("admin"),
  validate(updateProductSchema),
  productController.updateProduct,
);
router.put(
  "/:id",
  authMiddleware,
  authorize("admin"),
  validate(updateProductSchema),
  productController.updateProduct,
);
router.delete(
  "/:id",
  authMiddleware,
  authorize("admin"),
  validate(productIdParamsSchema),
  productController.deleteProduct,
);

export default router;
