import { startAbandonedCartJob } from "./abandoned-cart.job.js";
import { startLowStockJob } from "./low-stock.job.js";

export const startCronJobs = () => {
  startAbandonedCartJob();
  startLowStockJob();
};
