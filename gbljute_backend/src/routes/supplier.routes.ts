import { Router } from "express";
import { supplierController as c } from "../controllers/supplier.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { requirePermission } from "../middlewares/permission.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { handlePriceReplyUpload } from "../middlewares/price-reply-upload.middleware.js";
import {
  createPriceRequestSchema,
  createSupplierSchema,
  listPriceRequestsSchema,
  listSuppliersSchema,
  manualReplySchema,
  productCostsSchema,
  replyIdSchema,
  replyUploadSchema,
  saveChoicesSchema,
  priceRequestExcelSchema,
  priceRequestIdSchema,
  priceRequestStatusSchema,
  productOptionsSchema,
  supplierIdSchema,
  updatePriceRequestSchema,
  updateSupplierSchema,
} from "../validations/supplier.validation.js";

const view = [authMiddleware, requirePermission("suppliers:view")];
const edit = [writeLimiter, authMiddleware, requirePermission("suppliers:edit")];

/** Mounted at /suppliers. Factories. */
export const supplierRoutes = Router();
supplierRoutes.get("/", ...view, validate(listSuppliersSchema), c.list);
supplierRoutes.post("/", ...edit, validate(createSupplierSchema), c.create);
supplierRoutes.patch("/:id", ...edit, validate(updateSupplierSchema), c.update);
supplierRoutes.delete("/:id", ...edit, validate(supplierIdSchema), c.remove);

/** Mounted at /price-requests. Requests for factory prices. */
export const priceRequestRoutes = Router();
priceRequestRoutes.get("/", ...view, validate(listPriceRequestsSchema), c.listRequests);
priceRequestRoutes.get("/product-options", ...view, validate(productOptionsSchema), c.productOptions);
priceRequestRoutes.get("/:id", ...view, validate(priceRequestIdSchema), c.getRequest);
priceRequestRoutes.get("/:id/excel", ...view, validate(priceRequestExcelSchema), c.excel);
priceRequestRoutes.post("/", ...edit, validate(createPriceRequestSchema), c.createRequest);
priceRequestRoutes.patch("/:id", ...edit, validate(updatePriceRequestSchema), c.updateRequest);
priceRequestRoutes.patch("/:id/status", ...edit, validate(priceRequestStatusSchema), c.setStatus);
priceRequestRoutes.delete("/:id", ...edit, validate(priceRequestIdSchema), c.removeRequest);

// Factory replies, comparison choices and the resulting purchase costs.
priceRequestRoutes.get("/:id/replies", ...view, validate(priceRequestIdSchema), c.listReplies);
priceRequestRoutes.post("/:id/replies/preview", ...edit, handlePriceReplyUpload, validate(replyUploadSchema), c.previewReply);
priceRequestRoutes.post("/:id/replies", ...edit, handlePriceReplyUpload, validate(replyUploadSchema), c.uploadReply);
priceRequestRoutes.post("/:id/replies/manual", ...edit, validate(manualReplySchema), c.manualReply);
priceRequestRoutes.get("/:id/replies/:replyId/file", ...view, validate(replyIdSchema), c.replyFile);
priceRequestRoutes.delete("/:id/replies/:replyId", ...edit, validate(replyIdSchema), c.removeReply);
priceRequestRoutes.post("/:id/choices", ...edit, validate(saveChoicesSchema), c.saveChoices);

/** Mounted at /purchase-costs. What we pay factories, per product. Never public. */
export const purchaseCostRoutes = Router();
purchaseCostRoutes.get("/", ...view, validate(productCostsSchema), c.productCosts);
