import cron from "node-cron";
import logger from "../config/logger.js";
import { emailService } from "../services/email.service.js";
import { CartRepository } from "../repositories/cart.repository.js";
import { UserRepository } from "../repositories/user.repository.js";
import { NotificationLogRepository } from "../repositories/notification-log.repository.js";
import { Cart } from "../models/cart.model.js";
import { User } from "../models/user.model.js";
import { NotificationLog } from "../models/notification-log.model.js";

const cartRepo = new CartRepository(Cart);
const userRepo = new UserRepository(User);
const notificationLogRepo = new NotificationLogRepository(NotificationLog);

const processReminder = async (hours: number, reminder: 1 | 2) => {
  const carts = await cartRepo.findForAbandonedReminder(hours, reminder - 1);

  for (const cart of carts) {
    const user = await userRepo.findById(String(cart.user));
    if (!user?.email) {
      await notificationLogRepo.create({
        type: "abandoned_cart",
        channel: "email",
        recipient: "unknown",
        status: "skipped",
        cart: cart._id,
        reminder,
        message: "User or email not found",
      });
      continue;
    }

    if (user.marketingEmailsEnabled === false) {
      await notificationLogRepo.create({
        type: "abandoned_cart",
        channel: "email",
        recipient: user.email,
        status: "skipped",
        cart: cart._id,
        reminder,
        message: "User unsubscribed from marketing emails",
      });
      continue;
    }

    const sent = await emailService.sendAbandonedCartEmail(user.email, cart, {
      reminder,
      userName: user.name,
      userId: String(user._id),
      language: user.preferredLanguage ?? "en",
    });

    if (!sent) {
      await notificationLogRepo.create({
        type: "abandoned_cart",
        channel: "email",
        recipient: user.email,
        status: "failed",
        cart: cart._id,
        reminder,
        message: "Email transport failed",
      });
      continue;
    }

    const update =
      reminder === 1
        ? {
            isAbandoned: true,
            abandonedRemindersSent: 1,
            firstAbandonedEmailAt: new Date(),
          }
        : {
            abandonedRemindersSent: 2,
            secondAbandonedEmailAt: new Date(),
          };

    await cartRepo.update(String(cart._id), update);
    await notificationLogRepo.create({
      type: "abandoned_cart",
      channel: "email",
      recipient: user.email,
      status: "sent",
      cart: cart._id,
      reminder,
      message: reminder === 1 ? "First reminder (6h)" : "Second reminder (24h)",
    });
  }

  logger.info(
    `Abandoned cart reminder ${reminder} processed ${carts.length} cart(s)`,
  );
};

export const runAbandonedCartJob = async () => {
  await processReminder(6, 1);
  await processReminder(24, 2);
};

export const startAbandonedCartJob = () => {
  cron.schedule("0 * * * *", () => {
    runAbandonedCartJob().catch((error: Error) => {
      logger.error(error.stack || error.message);
    });
  });

  logger.info("Abandoned cart cron scheduled (every hour)");
};
