import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { corsOptions } from "./utils/cors.util.js";
import { connectDatabase } from "./config/database.js";
import { connectRedis } from "./config/redis.js";
import logger from "./config/logger.js";
import { requestIdMiddleware } from "./middlewares/request-id.middleware.js";
import { cookieMiddleware } from "./middlewares/cookie.middleware.js";
import { languageMiddleware } from "./middlewares/language.middleware.js";
import { localizeResponseMiddleware } from "./middlewares/localize.middleware.js";
import { loggerMiddleware } from "./middlewares/logger.middleware.js";
import { sanitizeMiddleware } from "./middlewares/sanitize.middleware.js";
import { apiLimiter } from "./middlewares/rate-limit.middleware.js";
import { csrfMiddleware } from "./middlewares/csrf.middleware.js";
import { priceLockMiddleware } from "./middlewares/price-lock.middleware.js";
import {
  errorHandler,
  notFoundHandler,
} from "./middlewares/error-handler.js";
import { startCronJobs } from "./jobs/index.js";
import userRoutes from "./routes/user.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import subcategoryRoutes from "./routes/subcategory.routes.js";
import familyCatalogueRoutes from "./routes/family-catalogue.routes.js";
import productRoutes from "./routes/product.routes.js";
import cartRoutes from "./routes/cart.routes.js";
import orderRoutes from "./routes/order.routes.js";
import reviewRoutes from "./routes/review.routes.js";
import wishlistRoutes from "./routes/wishlist.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import wholesaleRoutes from "./routes/wholesale.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import cmsRoutes from "./routes/cms.routes.js";
import templateRoutes from "./routes/template.routes.js";
import quotationRoutes from "./routes/quotation.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import importRoutes from "./routes/import.routes.js";
import staffRoleRoutes from "./routes/staff-role.routes.js";
import portRoutes from "./routes/port.routes.js";
import { priceRequestRoutes, purchaseCostRoutes, supplierRoutes } from "./routes/supplier.routes.js";
import { quotationService } from "./services/quotation.service.js";

const app = express();
app.set("trust proxy", 1);

app.use(requestIdMiddleware);
app.use(cookieParser(env.COOKIE_SECRET));
app.use(cookieMiddleware);
app.use(languageMiddleware);
app.use(localizeResponseMiddleware);
app.use(apiLimiter);
app.use(cors(corsOptions));
app.use(csrfMiddleware);
app.use(helmet());
app.use(compression());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeMiddleware);
app.use(loggerMiddleware);
app.use(priceLockMiddleware);
app.use(
  morgan(env.NODE_ENV === "production" ? "combined" : "dev", {
    stream: {
      write: (message) => logger.http(message.trim()),
    },
  }),
);

app.get("/health", (_req, res) => {
  res.status(200).json({ success: true, message: "OK" });
});

app.use("/api/v1/users", userRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/subcategories", subcategoryRoutes);
app.use("/api/v1/subcategories", subcategoryRoutes);
app.use("/api/v1/catalogue", familyCatalogueRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/products", productRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/wishlist", wishlistRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/wholesale", wholesaleRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/uploads", uploadRoutes);
app.use("/api/v1/cms", cmsRoutes);
app.use("/api/v1/templates", templateRoutes);
app.use("/api/v1/quotations", quotationRoutes);
app.use("/api/v1/settings", settingsRoutes);
app.use("/api/v1/import", importRoutes);
app.use("/api/v1/staff-roles", staffRoleRoutes);
app.use("/api/v1/ports", portRoutes);
app.use("/api/v1/suppliers", supplierRoutes);
app.use("/api/v1/price-requests", priceRequestRoutes);
app.use("/api/v1/purchase-costs", purchaseCostRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const handleUnhandledRejection = (reason: unknown) => {
  const message =
    reason instanceof Error ? reason.stack || reason.message : String(reason);
  logger.error(`Unhandled rejection: ${message}`);
};

process.on("unhandledRejection", handleUnhandledRejection);

process.on("uncaughtException", (error: Error) => {
  logger.error(`Uncaught exception: ${error.stack || error.message}`);
  process.exit(1);
});

const start = async () => {
  await connectDatabase();
  await connectRedis();
  // Quotation statuses were renamed in Phase 6 (pending → new, sent → quoted, …).
  const renamed = await quotationService.migrateLegacyStatuses();
  if (renamed) logger.info(`Renamed the status of ${renamed} quotation(s) to the Phase 6 names`);
  startCronJobs();

  app.listen(env.PORT, "0.0.0.0", () => {
    logger.info(`Server running on port ${env.PORT} (${env.NODE_ENV})`);
  });
};

start().catch((error: Error) => {
  logger.error(error.stack || error.message);
  process.exit(1);
});

export default app;
