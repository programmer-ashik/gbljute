import { startAbandonedCartJob } from "./abandoned-cart.job.js";
import { startLowStockJob } from "./low-stock.job.js";
import { startProductTranslationJob } from "./product-translation.job.js";
import { startCategoryTranslationJob } from "./category-translation.job.js";

export const startCronJobs = () => {
  startAbandonedCartJob();
  startLowStockJob();
  startProductTranslationJob();
  startCategoryTranslationJob();
};
