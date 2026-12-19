import cron from "node-cron";
import logger from "../config/logger.js";
import { runProductTranslationJob } from "../services/product-translation.service.js";

let running = false;

const processPendingProduct = async () => {
  if (running) return;
  running = true;
  try {
    // Drain a bounded batch so imports/backfills do not wait one minute per SKU.
    for (let processed = 0; processed < 10; processed += 1) {
      if (!await runProductTranslationJob()) break;
    }
  } catch (error) {
    logger.error(`Product translation job failed: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    running = false;
  }
};

/** The MongoDB pending flag is durable; this only starts the next attempt sooner. */
export const triggerProductTranslationJob = () => {
  setImmediate(() => { void processPendingProduct(); });
};

export const startProductTranslationJob = () => {
  cron.schedule("* * * * *", () => { void processPendingProduct(); });
  logger.info("Product translation cron scheduled (every minute)");
};
