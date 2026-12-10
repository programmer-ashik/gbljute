import { createClient } from "redis";
import { env } from "./env.js";
import logger from "./logger.js";

export const redisClient = createClient({
  url: env.REDIS_URL,
});

redisClient.on("error", (error: Error) => {
  logger.error(error.stack || error.message);
});

export const connectRedis = async (): Promise<void> => {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
    logger.info("Redis connected");
  } catch (error) {
    logger.warn(
      `Redis unavailable, continuing without cache: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
};

export const cacheGet = async <T>(key: string): Promise<T | null> => {
  if (!redisClient.isOpen) {
    return null;
  }

  const value = await redisClient.get(key);
  return value ? (JSON.parse(value) as T) : null;
};

export const cacheSet = async (
  key: string,
  value: unknown,
  ttlSeconds = 300,
): Promise<void> => {
  if (!redisClient.isOpen) {
    return;
  }

  await redisClient.set(key, JSON.stringify(value), { EX: ttlSeconds });
};

export const cacheDel = async (key: string): Promise<void> => {
  if (!redisClient.isOpen) {
    return;
  }

  await redisClient.del(key);
};
