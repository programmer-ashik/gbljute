import cron from "node-cron";
import logger from "../config/logger.js";
import { runProductTranslationJob } from "../services/product-translation.service.js";

let running = false;

export const startProductTranslationJob = () => {
  cron.schedule("* * * * *", async () => {
    if (running) return;
    running = true;
    try {
      await runProductTranslationJob();
    } catch (error) {
      logger.error(`Product translation job failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      running = false;
    }
  });
  logger.info("Product translation cron scheduled (every minute)");
};
