import cron from "node-cron";
import logger from "../config/logger.js";
import { runCategoryTranslationJob } from "../services/category-translation.service.js";

let running = false;

const processPendingCategory = async () => {
  if (running) return;
  running = true;
  try {
    for (let processed = 0; processed < 10; processed += 1) {
      if (!await runCategoryTranslationJob()) break;
    }
  } catch (error) {
    logger.error(
      `Category translation job failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  } finally {
    running = false;
  }
};

export const triggerCategoryTranslationJob = () => {
  setImmediate(() => {
    void processPendingCategory();
  });
};

export const startCategoryTranslationJob = () => {
  cron.schedule("* * * * *", () => {
    void processPendingCategory();
  });
  logger.info("Category translation cron scheduled (every minute)");
};
