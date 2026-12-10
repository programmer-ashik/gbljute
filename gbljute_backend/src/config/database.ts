import mongoose from "mongoose";
import { env } from "./env.js";
import logger from "./logger.js";

export const connectDatabase = async (): Promise<void> => {
  mongoose.set("strictQuery", true);

  await mongoose.connect(env.MONGODB_URI);

  logger.info("MongoDB connected");
};

mongoose.connection.on("disconnected", () => {
  logger.warn("MongoDB disconnected");
});

mongoose.connection.on("error", (error) => {
  logger.error(error.stack || error.message);
});
