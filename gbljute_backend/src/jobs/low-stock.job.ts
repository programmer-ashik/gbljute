import cron from "node-cron";
import { env } from "../config/env.js";
import logger from "../config/logger.js";
import { emailService } from "../services/email.service.js";
import { ProductRepository } from "../repositories/product.repository.js";
import { NotificationLogRepository } from "../repositories/notification-log.repository.js";
import { Product } from "../models/product.model.js";
import { NotificationLog } from "../models/notification-log.model.js";

const productRepo = new ProductRepository(Product);
const notificationLogRepo = new NotificationLogRepository(NotificationLog);

export const runLowStockJob = async () => {
  const products = await productRepo.findAll({
    isActive: true,
    "variants.stock": { $lt: 5 },
  });

  const lowStockItems = products.flatMap((product) =>
    product.variants
      .filter((variant) => variant.stock < 5)
      .map((variant) => ({
        name: product.name,
        sku: variant.sku,
        stock: variant.stock,
      })),
  );

  if (lowStockItems.length === 0) {
    logger.info("Low stock job: no variants below threshold");
    return;
  }

  const sent = await emailService.sendLowStockEmail(
    env.ADMIN_EMAIL,
    lowStockItems,
  );

  await notificationLogRepo.create({
    type: "low_stock",
    channel: "email",
    recipient: env.ADMIN_EMAIL,
    status: sent ? "sent" : "failed",
    message: `${lowStockItems.length} low-stock variant(s)`,
    metadata: { count: lowStockItems.length },
  });

  logger.info(`Low stock job emailed ${lowStockItems.length} variant(s)`);
};

export const startLowStockJob = () => {
  cron.schedule("0 9 * * *", () => {
    runLowStockJob().catch((error: Error) => {
      logger.error(error.stack || error.message);
    });
  });

  logger.info("Low stock cron scheduled (daily 09:00)");
};
